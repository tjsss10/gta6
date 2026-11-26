'use strict';
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');
const mail = require('./mail');
const v = require('./validate');
const { HttpError, readBody, send, parseCookies, serializeCookie, clientIp } = require('./http');

const COOKIE = 'gta6_sid';
const SESSION_DAYS = 30;
const RESET_MINUTES = 30;
const BCRYPT_COST = 10;
const PAYOUTS = { join: 2500, watch: 1000, roadtrip: 2500, crew: 500, quiz: 5000, wanted: 2000, history: 500, share: 1000 };
const DUMMY_HASH = bcrypt.hashSync('timing-safe-placeholder', BCRYPT_COST);

const sha = function (s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); };
const newToken = function () { return crypto.randomBytes(32).toString('base64url'); };
const now = function () { return new Date(); };
const later = function (ms) { return new Date(Date.now() + ms); };

function isDev() { return process.env.GTA6_DEV === '1'; }
function isSecure(req) { return !isDev() || String(req.headers['x-forwarded-proto'] || '').indexOf('https') > -1; }

function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  if (isDev()) return 'http://' + req.headers.host;
  return 'https://' + (req.headers['x-forwarded-host'] || req.headers.host);
}

/* ---------- helpers ---------- */
function asJson(x) {
  if (x == null) return null;
  if (typeof x === 'object') return x;
  try { return JSON.parse(x); } catch (e) { return null; }
}
function missionsDone(p) { return Object.keys(p.m || {}).filter(function (k) { return PAYOUTS[k]; }).length; }
function stars(p) { return Math.round(missionsDone(p) / Object.keys(PAYOUTS).length * 5); }
function licenseNo(id) { return 'LN-' + String(id).padStart(7, '0'); }

function publicUser(u) {
  const p = v.progress(asJson(u.progress));
  return {
    id: Number(u.id),
    email: u.email,
    displayName: u.display_name,
    avatar: v.avatar(asJson(u.avatar)),
    cash: Number(u.cash),
    progress: p,
    wanted: stars(p),
    showOnBoard: !!Number(u.show_on_board),
    memberSince: u.created_at instanceof Date ? u.created_at.toISOString() : String(u.created_at),
    licenseNo: licenseNo(u.id)
  };
}

async function limit(key, max, windowSec) {
  const k = key.slice(0, 190);
  const rows = await db.q('SELECT hits, reset_at FROM rate_limits WHERE k = ?', [k]);
  if (!rows.length || new Date(rows[0].reset_at) <= now()) {
    await db.q('INSERT INTO rate_limits (k, hits, reset_at) VALUES (?, 1, ?) ON CONFLICT (k) DO UPDATE SET hits = 1, reset_at = EXCLUDED.reset_at', [k, later(windowSec * 1000)]);
    return;
  }
  if (rows[0].hits >= max) throw new HttpError(429, 'Too many attempts. Wait a few minutes, then try again.');
  await db.q('UPDATE rate_limits SET hits = hits + 1 WHERE k = ?', [k]);
}

async function startSession(req, res, userId) {
  const t = newToken();
  await db.q('INSERT INTO sessions (id, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)',
    [sha(t), userId, now(), later(SESSION_DAYS * 864e5), String(req.headers['user-agent'] || '').slice(0, 200)]);
  res.setHeader('Set-Cookie', serializeCookie(COOKIE, t, { maxAge: SESSION_DAYS * 86400, secure: isSecure(req) }));
}

function endSessionCookie(req, res) {
  res.setHeader('Set-Cookie', serializeCookie(COOKIE, '', { maxAge: 0, secure: isSecure(req) }));
}

async function currentUser(req) {
  const t = parseCookies(req)[COOKIE];
  if (!t || t.length > 100) return null;
  const rows = await db.q(
    'SELECT u.*, s.id AS sid FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ? LIMIT 1',
    [sha(t), now()]);
  return rows[0] || null;
}

async function requireUser(req) {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, 'Your session has ended. Sign in again to continue.');
  return u;
}

async function findByEmail(email) {
  const rows = await db.q('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  return rows[0] || null;
}

async function userById(id) {
  const rows = await db.q('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

/* Merge saved progress with what the browser sends. Missions and regions only ever add up;
   cash may only grow by what the new missions pay plus a small allowance for clicks and quiz answers. */
function mergeProgress(prevCash, prevP, incomingCash, incomingP) {
  const m = Object.assign({}, prevP.m);
  let newlyPaid = 0;
  Object.keys(incomingP.m).forEach(function (k) { if (!m[k]) { m[k] = true; newlyPaid += PAYOUTS[k] || 0; } });
  const regions = prevP.regions.slice();
  incomingP.regions.forEach(function (r) { if (regions.indexOf(r) < 0) regions.push(r); });
  const p = { m: m, regions: regions, tracker: incomingP.tracker, quizBest: Math.max(prevP.quizBest, incomingP.quizBest) };
  const ceiling = prevCash + newlyPaid + 15000;
  const cash = Math.max(prevCash, Math.min(incomingCash, ceiling));
  return { cash: cash, progress: v.progress(p) };
}

/* ---------- route handlers ---------- */
const routes = {};

routes['GET health'] = async function (req, res) {
  let dbOk = false;
  try { await db.q('SELECT 1 AS ok'); dbOk = true; } catch (e) { console.error('[health] db', e.code || e.message); }
  send(res, dbOk ? 200 : 503, { ok: dbOk, db: dbOk, mail: mail.configured() });
};

routes['POST auth/register'] = async function (req, res, body) {
  await limit('reg:ip:' + clientIp(req), 10, 3600);
  const email = v.email(body.email);
  const password = v.password(body.password);
  const name = v.displayName(body.displayName);
  const avatar = v.avatar(body.avatar);
  if (body.consent !== true) throw new HttpError(400, 'Tick the box to agree to the privacy notice.');
  if (await findByEmail(email)) throw new HttpError(409, 'There\'s already an account with this email. Sign in instead, or reset your password.');

  const guest = v.progress(body.progress);
  const start = mergeProgress(0, v.progress({}), v.cash(body.cash), guest);
  start.progress.m.join = true;
  start.cash += PAYOUTS.join;

  const hash = await bcrypt.hash(password, BCRYPT_COST);
  const t = now();
  let newId;
  try {
    const rows = await db.q(
      'INSERT INTO users (email, password_hash, display_name, avatar, cash, progress, missions_done, show_on_board, created_at, updated_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?) RETURNING id',
      [email, hash, name, JSON.stringify(avatar), start.cash, JSON.stringify(start.progress), missionsDone(start.progress), t, t, t]);
    newId = rows[0].id;
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'There\'s already an account with this email. Sign in instead, or reset your password.');
    throw e;
  }
  await startSession(req, res, newId);
  send(res, 201, { user: publicUser(await userById(newId)) });
};

routes['POST auth/login'] = async function (req, res, body) {
  const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
  const password = String(body.password || '').slice(0, 200);
  if (!email || !password) throw new HttpError(400, 'Enter your email and password.');
  await limit('login:ip:' + clientIp(req), 40, 900);
  await limit('login:em:' + email, 8, 900);
  const u = await findByEmail(email);
  const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !ok) throw new HttpError(401, 'Wrong email or password.');
  await db.q('UPDATE users SET last_login_at = ? WHERE id = ?', [now(), u.id]);
  await db.q('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?', [u.id, now()]);
  await startSession(req, res, u.id);
  send(res, 200, { user: publicUser(u) });
};

routes['POST auth/logout'] = async function (req, res) {
  const t = parseCookies(req)[COOKIE];
  if (t) await db.q('DELETE FROM sessions WHERE id = ?', [sha(t)]);
  endSessionCookie(req, res);
  send(res, 200, { ok: true });
};

routes['POST auth/forgot'] = async function (req, res, body) {
  const generic = { ok: true, message: 'If that email has an account, a reset link is on its way. Check your inbox and spam folder.' };
  if (!mail.configured() && !isDev()) {
    throw new HttpError(503, 'Password reset emails aren\'t switched on yet. Try again later.');
  }
  await limit('forgot:ip:' + clientIp(req), 10, 3600);
  const email = v.email(body.email);
  await limit('forgot:em:' + email, 3, 3600);
  const u = await findByEmail(email);
  if (u) {
    const t = newToken();
    await db.q('INSERT INTO password_resets (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
      [sha(t), u.id, now(), later(RESET_MINUTES * 60000)]);
    const link = appUrl(req) + '/?reset=' + t;
    try { await mail.sendReset(u.email, u.display_name, link); }
    catch (e) { console.error('[mail] send failed', e.code || e.message); }
    if (isDev()) generic.devLink = link;
  }
  send(res, 200, generic);
};

async function validReset(token) {
  if (!token || String(token).length > 100) return null;
  const rows = await db.q('SELECT * FROM password_resets WHERE id = ? AND used_at IS NULL AND expires_at > ? LIMIT 1', [sha(token), now()]);
  return rows[0] || null;
}

routes['GET auth/reset'] = async function (req, res, body, query) {
  const r = await validReset(query.get('token'));
  if (!r) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');
  send(res, 200, { ok: true });
};

routes['POST auth/reset'] = async function (req, res, body) {
  await limit('reset:ip:' + clientIp(req), 20, 3600);
  const r = await validReset(body.token);
  if (!r) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');
  const password = v.password(body.password);
  const hash = await bcrypt.hash(password, BCRYPT_COST);
  await db.q('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [hash, now(), r.user_id]);
  await db.q('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL', [now(), r.user_id]);
  await db.q('DELETE FROM sessions WHERE user_id = ?', [r.user_id]);
  await startSession(req, res, r.user_id);
  send(res, 200, { user: publicUser(await userById(r.user_id)) });
};

routes['GET me'] = async function (req, res) {
  const u = await currentUser(req);
  send(res, 200, { user: u ? publicUser(u) : null });
};

routes['PATCH me'] = async function (req, res, body) {
  const u = await requireUser(req);
  const sets = [], vals = [];
  if (body.displayName !== undefined) { sets.push('display_name = ?'); vals.push(v.displayName(body.displayName)); }
  if (body.avatar !== undefined) { sets.push('avatar = ?'); vals.push(JSON.stringify(v.avatar(body.avatar))); }
  if (body.showOnBoard !== undefined) { sets.push('show_on_board = ?'); vals.push(body.showOnBoard ? 1 : 0); }
  if (!sets.length) throw new HttpError(400, 'Nothing to update.');
  sets.push('updated_at = ?'); vals.push(now()); vals.push(u.id);
  await db.q('UPDATE users SET ' + sets.join(', ') + ' WHERE id = ?', vals);
  send(res, 200, { user: publicUser(await userById(u.id)) });
};

routes['POST me/password'] = async function (req, res, body) {
  const u = await requireUser(req);
  await limit('pw:user:' + u.id, 10, 3600);
  const ok = await bcrypt.compare(String(body.current || ''), u.password_hash);
  if (!ok) throw new HttpError(400, 'Your current password is wrong.');
  const hash = await bcrypt.hash(v.password(body.password), BCRYPT_COST);
  await db.q('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [hash, now(), u.id]);
  await db.q('DELETE FROM sessions WHERE user_id = ? AND id <> ?', [u.id, u.sid]);
  send(res, 200, { ok: true });
};

routes['DELETE me'] = async function (req, res, body) {
  const u = await requireUser(req);
  await limit('del:user:' + u.id, 10, 3600);
  const ok = await bcrypt.compare(String(body.password || ''), u.password_hash);
  if (!ok) throw new HttpError(400, 'That password is wrong, so your account was not deleted.');
  await db.q('DELETE FROM sessions WHERE user_id = ?', [u.id]);
  await db.q('DELETE FROM password_resets WHERE user_id = ?', [u.id]);
  await db.q('DELETE FROM users WHERE id = ?', [u.id]);
  endSessionCookie(req, res);
  send(res, 200, { ok: true });
};

routes['PUT progress'] = async function (req, res, body) {
  const u = await requireUser(req);
  const prevP = v.progress(asJson(u.progress));
  const merged = mergeProgress(Number(u.cash), prevP, v.cash(body.cash), v.progress(body.progress));
  await db.q('UPDATE users SET cash = ?, progress = ?, missions_done = ?, updated_at = ? WHERE id = ?',
    [merged.cash, JSON.stringify(merged.progress), missionsDone(merged.progress), now(), u.id]);
  send(res, 200, { cash: merged.cash, progress: merged.progress, wanted: stars(merged.progress) });
};

routes['GET leaderboard'] = async function (req, res) {
  const rows = await db.q('SELECT id, display_name, avatar, cash, progress, missions_done FROM users WHERE show_on_board = 1 ORDER BY missions_done DESC, cash DESC, id ASC LIMIT 25');
  const countRows = await db.q('SELECT COUNT(*) AS n FROM users');
  const list = rows.map(function (u, i) {
    const p = v.progress(asJson(u.progress));
    return { rank: i + 1, id: Number(u.id), displayName: u.display_name, avatar: v.avatar(asJson(u.avatar)), cash: Number(u.cash), missions: Number(u.missions_done), wanted: stars(p) };
  });
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=20, stale-while-revalidate=60');
  send(res, 200, { players: Number(countRows[0].n), leaders: list });
};

/* ---------- entry ---------- */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    return new URL(origin).host === host;
  } catch (e) { return false; }
}

async function handle(req, res) {
  try {
    const url = new URL(req.url, 'http://local');
    let route = (req.query && req.query.route) || url.searchParams.get('route') || url.pathname.replace(/^\/api\/?/, '');
    if (Array.isArray(route)) route = route.join('/');
    route = String(route).replace(/^\/+|\/+$/g, '');
    const key = req.method + ' ' + route;
    const fn = routes[key];
    if (!fn) {
      const known = Object.keys(routes).some(function (k) { return k.split(' ')[1] === route; });
      throw new HttpError(known ? 405 : 404, known ? 'That method is not allowed here.' : 'Not found.');
    }
    let body = {};
    if (req.method !== 'GET') {
      if (req.headers['x-gta6'] !== '1' || !sameOrigin(req)) throw new HttpError(403, 'Request blocked. Reload the page and try again.');
      body = await readBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'The request body must be a JSON object.');
    }
    await fn(req, res, body, url.searchParams);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    console.error('[api]', e && (e.code || e.message), e && e.stack);
    const dbDown = e && /ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|28P01|57P0|08\d\d\d|timeout/i.test(String(e.code || e.message));
    send(res, dbDown ? 503 : 500, { error: dbDown ? 'Our database is not reachable right now. Try again in a minute.' : 'Something went wrong on our side. Try again in a moment.' });
  }
}

module.exports = { handle };

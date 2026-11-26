'use strict';
// End-to-end API check. Usage: BASE=http://localhost:3000 node scripts/smoke-test.js
const BASE = process.env.BASE || 'http://localhost:3000';
let cookie = '';
let passed = 0, failed = 0;

async function call(method, path, body, opts) {
  opts = opts || {};
  const headers = {};
  if (method !== 'GET' && !opts.noCsrf) headers['X-GTA6'] = '1';
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie && !opts.noCookie) headers.Cookie = cookie;
  const r = await fetch(BASE + '/api/' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const set = r.headers.get('set-cookie');
  if (set) { const v = set.split(';')[0]; cookie = /=$/.test(v) ? '' : v; }
  let data = {};
  try { data = await r.json(); } catch (e) {}
  return { status: r.status, data, setCookie: set };
}

function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS  ' + name); }
  else { failed++; console.log('  FAIL  ' + name + (extra ? '  ->  ' + JSON.stringify(extra) : '')); }
}

(async function () {
  const email = 'smoke+' + Date.now() + '@example.com';
  const pw = 'Vice-City-2026!';
  let r;

  r = await call('GET', 'health');
  check('health reports database up', r.status === 200 && r.data.db === true, r.data);

  r = await call('POST', 'auth/register', { email, password: pw, displayName: 'Smoke', consent: true }, { noCsrf: true });
  check('mutating request without CSRF header is blocked', r.status === 403, r);

  r = await call('POST', 'auth/register', { email: 'nope', password: pw, displayName: 'Smoke', consent: true });
  check('bad email rejected', r.status === 400, r.data);
  r = await call('POST', 'auth/register', { email, password: 'short', displayName: 'Smoke', consent: true });
  check('short password rejected', r.status === 400, r.data);
  r = await call('POST', 'auth/register', { email, password: pw, displayName: '<script>', consent: true });
  check('unsafe display name rejected', r.status === 400, r.data);
  r = await call('POST', 'auth/register', { email, password: pw, displayName: 'Smoke', consent: false });
  check('missing consent rejected', r.status === 400, r.data);

  r = await call('POST', 'auth/register', {
    email: email.toUpperCase(), password: pw, displayName: '  Tommy  V ', consent: true,
    avatar: { outfit: 'tommy', hair: 'slick', skin: 'nope' },
    cash: 99999999, progress: { m: { watch: true, fake: true }, regions: ['vice', 'mars'], tracker: [1, 1, 99], quizBest: 42 }
  });
  check('register succeeds', r.status === 201 && r.data.user, r.data);
  const u = r.data.user || {};
  check('session cookie is HttpOnly + SameSite', /HttpOnly/i.test(r.setCookie || '') && /SameSite=Lax/i.test(r.setCookie || ''), r.setCookie);
  check('email normalised to lower case', u.email === email);
  check('display name trimmed', u.displayName === 'Tommy V', u.displayName);
  check('invalid avatar values replaced', u.avatar && u.avatar.outfit === 'tommy' && u.avatar.skin === 's3', u.avatar);
  check('guest progress sanitised', u.progress && u.progress.m.watch && !u.progress.m.fake && u.progress.regions.join() === 'vice' && u.progress.tracker.join() === '1' && u.progress.quizBest === 10, u.progress);
  check('join mission awarded', u.progress && u.progress.m.join === true);
  check('cheated starting cash capped', u.cash <= 1000 + 15000 + 2500, u.cash);
  check('licence number issued', /^LN-\d{7}$/.test(u.licenseNo), u.licenseNo);

  r = await call('GET', 'me');
  check('me returns signed-in user', r.data.user && r.data.user.email === email, r.data);

  r = await call('POST', 'auth/register', { email, password: pw, displayName: 'Again', consent: true });
  check('duplicate email rejected (409)', r.status === 409, r.data);

  r = await call('PATCH', 'me', { displayName: 'Lucia Fan', avatar: { outfit: 'inmate', extra: 'aviators' }, showOnBoard: true });
  check('profile update', r.status === 200 && r.data.user.displayName === 'Lucia Fan' && r.data.user.avatar.outfit === 'inmate', r.data);

  const before = r.data.user.cash;
  r = await call('PUT', 'progress', { cash: 50000000, progress: { m: { join: true, watch: true, quiz: true }, regions: ['keys'], tracker: [0, 2, 4], quizBest: 9 } });
  check('progress saved and cash capped', r.status === 200 && r.data.cash <= before + 5000 + 15000 && r.data.progress.m.quiz && r.data.progress.regions.length === 2, r.data);
  r = await call('PUT', 'progress', { cash: 0, progress: { m: {}, regions: [], tracker: [], quizBest: 0 } });
  check('missions, regions and cash never go backwards', r.data.progress.m.quiz && r.data.cash > 0 && r.data.progress.quizBest === 10, r.data);

  r = await call('GET', 'leaderboard');
  check('leaderboard lists players without emails', r.status === 200 && Array.isArray(r.data.leaders) && !JSON.stringify(r.data).includes('@'), r.data);

  r = await call('POST', 'auth/logout', {});
  check('logout', r.status === 200 && !cookie);
  r = await call('GET', 'me');
  check('me is empty after logout', r.data.user === null, r.data);
  r = await call('PUT', 'progress', { cash: 1 });
  check('protected route needs sign-in (401)', r.status === 401, r.data);

  r = await call('POST', 'auth/login', { email, password: 'wrong-password' });
  check('wrong password rejected', r.status === 401 && r.data.error === 'Wrong email or password.', r.data);
  r = await call('POST', 'auth/login', { email: 'nobody@example.com', password: 'whatever1' });
  check('unknown email gives same message', r.status === 401 && r.data.error === 'Wrong email or password.', r.data);
  r = await call('POST', 'auth/login', { email: email.toUpperCase(), password: pw });
  check('login works (case-insensitive email)', r.status === 200 && r.data.user.displayName === 'Lucia Fan', r.data);

  let pw2 = pw;
  r = await call('POST', 'auth/forgot', { email: 'nobody@example.com' });
  if (r.status === 503) {
    check('forgot says email is not switched on yet (no SMTP)', /switched on/.test(r.data.error || ''), r.data);
  } else {
    check('forgot for unknown email looks the same', r.status === 200 && !r.data.devLink, r.data);
    r = await call('POST', 'auth/forgot', { email });
    if (r.data.devLink) {
      check('forgot creates a reset link', /\?reset=/.test(r.data.devLink), r.data);
      const token = r.data.devLink.split('reset=')[1];
      r = await call('GET', 'auth/reset?token=' + encodeURIComponent(token));
      check('reset link is valid', r.status === 200, r.data);
      r = await call('GET', 'auth/reset?token=bogus');
      check('bogus reset link rejected', r.status === 400, r.data);
      pw2 = 'Leonida-Keys-99';
      r = await call('POST', 'auth/reset', { token, password: pw2 });
      check('password reset signs you in', r.status === 200 && r.data.user && !!cookie, r.data);
      r = await call('POST', 'auth/reset', { token, password: 'another-one-1' });
      check('reset link works only once', r.status === 400, r.data);
      const keep = cookie;
      r = await call('POST', 'auth/login', { email, password: pw }, { noCookie: true });
      check('old password no longer works', r.status === 401, r.data);
      cookie = keep;
    } else {
      check('forgot accepted (email sent by SMTP)', r.status === 200, r.data);
    }
  }

  r = await call('POST', 'me/password', { current: 'nope', password: 'Grassrivers-1' });
  check('change password needs current password', r.status === 400, r.data);
  r = await call('POST', 'me/password', { current: pw2, password: 'Grassrivers-1' });
  check('change password', r.status === 200, r.data);

  r = await call('DELETE', 'me', { password: 'wrong' });
  check('delete account needs password', r.status === 400, r.data);
  r = await call('DELETE', 'me', { password: 'Grassrivers-1' });
  check('delete account', r.status === 200, r.data);
  r = await call('POST', 'auth/login', { email, password: 'Grassrivers-1' });
  check('deleted account cannot sign in', r.status === 401, r.data);

  r = await call('GET', 'nope');
  check('unknown route 404', r.status === 404, r.data);

  console.log('\n' + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error(e); process.exit(1); });

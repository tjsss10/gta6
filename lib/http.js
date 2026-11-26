'use strict';

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readBody(req) {
  // Vercel pre-parses JSON bodies; the local dev server does not.
  let pre;
  try { pre = req.body; } catch (e) { throw new HttpError(400, 'The request body is not valid JSON.'); }
  if (pre !== undefined && pre !== null) {
    if (typeof pre === 'string') {
      if (!pre) return {};
      try { return JSON.parse(pre); } catch (e) { throw new HttpError(400, 'The request body is not valid JSON.'); }
    }
    if (Buffer.isBuffer(pre)) pre = pre.toString('utf8') ? JSON.parse(pre.toString('utf8')) : {};
    return pre;
  }
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 64 * 1024) throw new HttpError(413, 'That request is too large.');
  }
  if (!data) return {};
  try { return JSON.parse(data); } catch (e) { throw new HttpError(400, 'The request body is not valid JSON.'); }
}

function send(res, status, obj, extraHeaders) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!res.getHeader('Cache-Control')) res.setHeader('Cache-Control', 'no-store');
  if (extraHeaders) for (const k in extraHeaders) res.setHeader(k, extraHeaders[k]);
  res.end(JSON.stringify(obj));
}

function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach(function (part) {
    const i = part.indexOf('=');
    if (i < 0) return;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
  });
  return out;
}

function serializeCookie(name, value, opts) {
  let c = name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; SameSite=Lax';
  if (opts && typeof opts.maxAge === 'number') c += '; Max-Age=' + opts.maxAge;
  if (opts && opts.secure) c += '; Secure';
  return c;
}

function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.headers['x-real-ip'] || '') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

module.exports = { HttpError, readBody, send, parseCookies, serializeCookie, clientIp };

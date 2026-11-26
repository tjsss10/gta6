'use strict';
const { HttpError } = require('./http');
const OPTIONS = require('../js/avatar-options.js');

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/;
const MISSIONS = ['join', 'watch', 'roadtrip', 'crew', 'quiz', 'wanted', 'history', 'share'];
const REGIONS = ['vice', 'keys', 'grass', 'gell', 'ambro', 'kalaga'];
const TRACKER_SIZE = 14;

function bad(msg) { return new HttpError(400, msg); }

function email(x) {
  const e = String(x == null ? '' : x).trim().toLowerCase();
  if (!e) throw bad('Enter your email address.');
  if (e.length > 254 || !EMAIL_RE.test(e)) throw bad('That email address doesn\'t look right. Check it and try again.');
  return e;
}

function password(x) {
  const p = String(x == null ? '' : x);
  if (p.length < 8) throw bad('Use at least 8 characters for your password.');
  if (p.length > 72) throw bad('Keep your password to 72 characters or fewer.');
  return p;
}

function displayName(x) {
  const n = String(x == null ? '' : x).trim().replace(/\s+/g, ' ');
  if (n.length < 2 || n.length > 20) throw bad('Pick a name between 2 and 20 characters.');
  if (!/^[\p{L}\p{N} _.'-]+$/u.test(n)) throw bad('Names can use letters, numbers, spaces and _ . \' -');
  return n;
}

function avatar(x) {
  const src = (x && typeof x === 'object') ? x : {};
  const out = {};
  Object.keys(OPTIONS).forEach(function (key) {
    const ids = OPTIONS[key].map(function (o) { return o.id; });
    out[key] = ids.indexOf(src[key]) > -1 ? src[key] : ids[0];
  });
  return out;
}

function progress(x) {
  const src = (x && typeof x === 'object') ? x : {};
  const m = {};
  const sm = (src.m && typeof src.m === 'object') ? src.m : {};
  MISSIONS.forEach(function (id) { if (sm[id] === true) m[id] = true; });
  const regions = Array.isArray(src.regions) ? REGIONS.filter(function (r) { return src.regions.indexOf(r) > -1; }) : [];
  const tracker = Array.isArray(src.tracker)
    ? src.tracker.filter(function (n, i, a) { return Number.isInteger(n) && n >= 0 && n < TRACKER_SIZE && a.indexOf(n) === i; }).sort(function (a, b) { return a - b; })
    : [];
  let quizBest = Number(src.quizBest);
  if (!Number.isInteger(quizBest) || quizBest < 0) quizBest = 0;
  if (quizBest > 10) quizBest = 10;
  return { m: m, regions: regions, tracker: tracker, quizBest: quizBest };
}

function cash(x) {
  const n = Math.floor(Number(x));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, 100000000);
}

module.exports = { email, password, displayName, avatar, progress, cash, MISSIONS };

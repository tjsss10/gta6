'use strict';
const nodemailer = require('nodemailer');

let transport = null;

function configured() {
  return !!(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: String(process.env.SMTP_PORT || 465) === '465',
      auth: { user: process.env.SMTP_USER, pass: String(process.env.SMTP_PASS).replace(/\s+/g, '') }
    });
  }
  return transport;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

function resetHtml(name, link) {
  return '<!doctype html><html><body style="margin:0;background:#07060c;font-family:Arial,Helvetica,sans-serif;color:#f6efe9">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#07060c;padding:32px 12px"><tr><td align="center">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#120d1d;border:1px solid #2b2140;border-radius:18px;overflow:hidden">' +
    '<tr><td style="background:linear-gradient(135deg,#ff4f9a,#ffa24c);padding:22px 28px;font-weight:900;font-size:22px;letter-spacing:2px;color:#fff">GTA VI FAN HUB</td></tr>' +
    '<tr><td style="padding:28px">' +
    '<p style="margin:0 0 6px;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#ffa24c">New mission</p>' +
    '<h1 style="margin:0 0 16px;font-size:26px;color:#fff">Reset your password</h1>' +
    '<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#d9cfe3">Hi ' + esc(name) + ', someone (hopefully you) asked to reset the password for your GTA VI Fan Hub account. The link works for 30 minutes and only once.</p>' +
    '<p style="margin:0 0 24px"><a href="' + esc(link) + '" style="display:inline-block;background:#ff4f9a;color:#fff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:999px">Choose a new password</a></p>' +
    '<p style="margin:0 0 8px;font-size:13px;color:#a99fb8">If the button doesn\'t work, copy this link into your browser:</p>' +
    '<p style="margin:0 0 20px;font-size:12px;word-break:break-all;color:#2ee6d6">' + esc(link) + '</p>' +
    '<p style="margin:0;font-size:13px;color:#a99fb8">Didn\'t ask for this? Ignore this email and your password stays the same.</p>' +
    '</td></tr><tr><td style="padding:16px 28px;border-top:1px solid #2b2140;font-size:11px;color:#7d7390">Unofficial fan site, not affiliated with Rockstar Games or Take-Two Interactive.</td></tr>' +
    '</table></td></tr></table></body></html>';
}

async function sendReset(to, name, link) {
  if (!configured()) {
    console.warn('[mail] SMTP is not configured; reset link for ' + to + ': ' + link);
    return false;
  }
  await getTransport().sendMail({
    from: { name: process.env.MAIL_FROM_NAME || 'GTA VI Fan Hub', address: process.env.SMTP_USER },
    to: to,
    subject: 'Reset your GTA VI Fan Hub password',
    text: 'Hi ' + name + ',\n\nUse this link to choose a new password. It works for 30 minutes and only once:\n' + link +
      '\n\nDidn\'t ask for this? Ignore this email and your password stays the same.\n\nGTA VI Fan Hub (unofficial fan site)',
    html: resetHtml(name, link)
  });
  return true;
}

module.exports = { sendReset, configured };

'use strict';
// Local development server: serves the static site and the same API that runs on Vercel.
// Usage: copy .env.example to .env, fill it in, then `npm run dev` and open http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');

(function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach(function (line) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) return;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  });
})();
process.env.GTA6_DEV = '1';

const { handle } = require('./lib/router');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml'
};
const BLOCKED = /^\/(\.env|\.git|node_modules|lib|scripts|server\.js|package)/;

http.createServer(function (req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) return handle(req, res);
  let p = decodeURIComponent(url.pathname);
  if (BLOCKED.test(p)) { res.statusCode = 404; return res.end('Not found'); }
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.statusCode = 403; return res.end(); }
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  fs.readFile(file, function (err, data) {
    if (err) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.end(fs.readFileSync(path.join(ROOT, '404.html')));
    }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
}).listen(PORT, function () { console.log('GTA VI Fan Hub running at http://localhost:' + PORT); });

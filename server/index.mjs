// Production server: the built site (dist/) and the backoffice API on one port.
//
//   npm run build && npm start        → http://localhost:8787
//
// Listens on every interface, so teammates on the same network can open the
// LAN address it prints.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, startBackoffice } from './backoffice.mjs';
import { typeOf } from './api.mjs';

const PORT = Number(process.env.PORT) || 8787;
const DIST = path.join(ROOT, 'dist');

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('[icarus] no build found — run `npm run build` first (or `npm run dev` for development).');
  process.exit(1);
}

const { handler, passwords } = await startBackoffice();

function serveStatic(req, res) {
  const url = new URL(req.url, 'http://local');
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  fs.stat(file, (err, st) => {
    // hash routing means every screen is index.html; anything else missing is a 404
    if (err || !st.isFile()) {
      if (rel === '/index.html' || !path.extname(rel)) return send(path.join(DIST, 'index.html'), 'no-cache');
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    const hashed = rel.startsWith('/assets/');
    send(file, hashed ? 'public, max-age=31536000, immutable' : rel.endsWith('.html') ? 'no-cache' : 'public, max-age=3600', st.size);
  });

  function send(file, cache, size) {
    res.writeHead(200, { 'Content-Type': typeOf(file) === 'application/octet-stream' ? guess(file) : typeOf(file), 'Cache-Control': cache, ...(size && { 'Content-Length': size }) });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  }
}

const guess = (file) =>
  ({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.ico': 'image/x-icon', '.map': 'application/json' })[
    path.extname(file).toLowerCase()
  ] ?? 'application/octet-stream';

http
  .createServer((req, res) => handler(req, res, () => serveStatic(req, res)))
  .listen(PORT, '0.0.0.0', () => {
    const lan = Object.values(os.networkInterfaces())
      .flat()
      .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
    console.log(`\n  Icarus is live\n`);
    console.log(`  Local:       http://localhost:${PORT}/`);
    if (lan) console.log(`  Network:     http://${lan}:${PORT}/`);
    console.log(`  Studio:      http://localhost:${PORT}/#/admin`);
    console.log(`  Passwords:   ${passwords()}
`);
  });

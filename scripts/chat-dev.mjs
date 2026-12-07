#!/usr/bin/env node
// Local preview of the site with the chat: serves the static files and /api/chat through the Vercel wrapper.
//   node scripts/chat-dev.mjs [port]   (default 4390)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const api = require('../api/chat.js');
const port = Number(process.argv[2] || 4390);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/chat') {
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(b)); };
    req.headers['x-forwarded-proto'] = 'http';
    return api(req, res);
  }
  let p = normalize(join(root, decodeURIComponent(url.pathname)));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  const exists = async (f) => { try { return (await stat(f)).isFile(); } catch { return false; } };
  if (!(await exists(p))) p = (await exists(p + '.html')) ? p + '.html' : join(p, 'index.html');
  try { const b = await readFile(p); res.setHeader('content-type', TYPES[extname(p)] || 'application/octet-stream'); res.end(b); }
  catch { res.statusCode = 404; res.end('not found'); }
}).listen(port, () => console.log(`RDCA with chat: http://localhost:${port}`));

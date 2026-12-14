// Servidor local de prueba: sirve el sitio estático y manda /api/puntada/* a la función real.
import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
const SITIO = process.env.SITIO;
const { default: handler } = await import(path.join(SITIO, 'netlify/functions/puntada.mjs'));
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.woff': 'font/woff', '.ics': 'text/calendar' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost:' + process.env.PUERTO);
  if (url.pathname.startsWith('/api/puntada/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const r = await handler(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), { ip: req.headers['x-ip-prueba'] || '127.0.0.1', deploy: { context: 'dev' } });
    const h = {}; r.headers.forEach((v, k) => (h[k] = v));
    res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  let p = path.join(SITIO, decodeURIComponent(url.pathname));
  try { if ((await fs.stat(p)).isDirectory()) p = path.join(p, 'index.html'); const b = await fs.readFile(p); res.writeHead(200, { 'content-type': tipos[path.extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end('404'); }
}).listen(process.env.PUERTO, () => console.log('listo', process.env.PUERTO));

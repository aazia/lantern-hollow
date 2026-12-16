// Tiny static file server for local play and tests (models can't load from file://).
// CLI: node tools/server.mjs [port]   Import: const s = await serve(); ... s.close()
// It builds the game first (Vite → dist/), so it always serves the current code: index.html and the bundle
// (/_app/) come from dist/, everything else (assets, src/creatures for the sheet tools) from the project as before.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const PUBLIC = ['index.html', 'assets/', 'src/', 'tools/sheet/', 'content/creatures/', 'content/plans/', 'content/rules/']; // never serve docs, .env, node_modules, etc.

export async function serve(port = 0) {
  const { build } = await import('vite');
  await build({ logLevel: 'warn' });
  const DIST = path.join(ROOT, 'dist');
  const srv = http.createServer((req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    const built = rel === 'index.html' || rel.startsWith('_app/');
    const base = built ? DIST : ROOT;
    const file = path.resolve(base, rel);
    const ok = file.startsWith(base + path.sep) && (built || PUBLIC.some(p => rel === p || rel.startsWith(p))) && fs.existsSync(file) && fs.statSync(file).isFile();
    if (!ok) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await serve(Number(process.argv[2] || 5178));
  console.log(`Lantern Hollow at ${s.url}/`);
}

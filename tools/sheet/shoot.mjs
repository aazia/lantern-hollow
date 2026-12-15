// Screenshots a sample-sheet page through a temporary local server, then stops it.
// node tools/sheet/shoot.mjs <page.html> <query> <out.png>
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const [page, query, out] = process.argv.slice(2);
const root = path.resolve('.');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
await p.goto(`http://127.0.0.1:${srv.address().port}/${page}?${query || ''}`);
await p.waitForFunction(() => window.__ready === 1, null, { timeout: 60000 }).catch(e => errors.push('not ready: ' + e.message));
await p.screenshot({ path: out });
console.log(JSON.stringify({ out, errors }));
await b.close(); srv.close();

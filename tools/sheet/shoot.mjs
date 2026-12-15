// Screenshots a sample-sheet page through a temporary local server, then stops it.
// node tools/sheet/shoot.mjs <page.html> <query> <out.png>
import { chromium } from '@playwright/test';
import { serve } from '../server.mjs';
const [page, query, out] = process.argv.slice(2);
const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
await p.goto(`${srv.url}/${page}?${query || ''}`);
await p.waitForFunction(() => window.__ready === 1, null, { timeout: 60000 }).catch(e => errors.push('not ready: ' + e.message));
await p.screenshot({ path: out });
console.log(JSON.stringify({ out, errors }));
await b.close(); srv.close();

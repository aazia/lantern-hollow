// Open a page and print its console/page errors: node tools/sheet/debugpage.mjs "<path?query>" [waitMs] [js expression to print]
import { chromium } from '@playwright/test';
import { serve } from '../server.mjs';
const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 480 } });
p.on('pageerror', e => console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
p.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(m.type().toUpperCase(), m.text().slice(0, 400)) });
p.on('requestfailed', r => console.log('REQFAIL', r.url()));
await p.goto(`${srv.url}/${process.argv[2]}`);
await p.waitForTimeout(+(process.argv[3] || 8000));
console.log('ready', await p.evaluate(() => window.__ready));
if (process.argv[4]) console.log(await p.evaluate(process.argv[4]));
await b.close(); srv.close();

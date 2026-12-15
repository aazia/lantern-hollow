// Screenshots creatures.html for several creatures/angles: node tools/sheet/shootcreatures.mjs <outdir> "<file>|<query>" ...
import { chromium } from '@playwright/test';
import { serve } from '../server.mjs';
const [out, ...jobs] = process.argv.slice(2);
const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 480 } });
const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
for (const j of jobs) { const [file, query] = j.split('|');
  await p.goto(`${srv.url}/tools/sheet/creatures.html?${query}`); await p.waitForFunction(() => window.__ready === 1, null, { timeout: 60000 });
  await p.screenshot({ path: `${out}/${file}.png` }) }
console.log(JSON.stringify({ errors })); await b.close(); srv.close();

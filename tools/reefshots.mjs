// Screenshots of the underwater reef: arrival view plus views over the reefs.
// node tools/reefshots.mjs <dir>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { serve } from './server.mjs';
const dir = process.argv[2] || '.';
const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
await p.goto(srv.url + '/index.html?shot');
await p.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
const views = { arrive: null, over: [6, 11, 70, 0, -.3], low: [-14, 5.5, 58, .2, -.05], side: [30, 8, 40, 1.2, -.2] };
for (const [name, v] of Object.entries(views)) {
  const url = await p.evaluate(v => { __h.dive(); if (v) __h.uwSet(...v); for (let i = 0; i < 40; i++) __h.step(1 / 60); return document.querySelector('canvas').toDataURL('image/png') }, v);
  fs.writeFileSync(`${dir}/uw-${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
}
console.log(JSON.stringify({ dir, errors }));
await b.close(); srv.close();

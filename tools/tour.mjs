// Screenshots of the must-keep areas: node tools/tour.mjs <outdir>
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';
const srv = await serve();
import path from 'node:path';
import fs from 'node:fs';
const dir = process.argv[2] || '.';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) });
await p.goto(srv.url + '/index.html' + '?shot');
await p.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
const snap = async name => { const d = await p.evaluate(() => { for (let i = 0; i < 60; i++) __h.step(1 / 60); return document.querySelector('canvas').toDataURL('image/png') }); fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(d.split(',')[1], 'base64')) };
const pts = await p.evaluate(() => ({ ...__h.pts }));
// village plaza, looking across it
await p.evaluate(([x, z]) => __h.set(x + 6, z + 6, Math.PI * .25, -.05), pts.PLAZA); await snap('village');
await p.evaluate(([x, z]) => __h.set(x + 5, z + 5, Math.PI * .25, -.02), pts.DANCE); await snap('glade');
await p.evaluate(() => __h.set(__h.rx(100) + 4, 108, Math.PI * .15, .32)); await snap('mushroom');
await p.evaluate(() => { __h.dive(); }); await snap('reef');
console.log(JSON.stringify({ dir, errors }));
await b.close(); srv.close();

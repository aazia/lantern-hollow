// Real frame time, uncapped (no vsync, headless): runs the normal requestAnimationFrame loop for a few seconds after "Step into the hollow".
// node tools/fps.mjs [q]   (DPR=1|2, default 2)
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';
const srv = await serve();
import path from 'node:path';
const q = process.argv[2];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DPR || 2) });
await p.goto(srv.url + '/index.html' + (q ? '?q=' + q : ''));
await p.waitForFunction(() => !/loading/i.test(document.getElementById('go').textContent), null, { timeout: 90000 });
await p.click('#go').catch(() => {});
await p.waitForTimeout(2000);
const r = await p.evaluate(() => new Promise(res => { const t = []; let last = performance.now(); const f = now => { t.push(now - last); last = now; if (t.length < 240) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({ median: +t[120].toFixed(1), p95: +t[228].toFixed(1), fps: +(1000 / t[120]).toFixed(0), slowPct: Math.round(t.filter(x => x > 16.7).length / t.length * 100), avgFps: Math.round(1000 * t.length / t.reduce((a, b) => a + b, 0)) }) } }; requestAnimationFrame(f) }));
console.log(JSON.stringify({ quality: q || 'default', dpr: Number(process.env.DPR || 2), ...r }));
await b.close(); srv.close();

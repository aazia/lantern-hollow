// Frame time benchmark on the real GPU: node tools/perf.mjs [quality]
// Steps 240 frames at the fixed riverbank camera and syncs the GPU after each one.
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';
const srv = await serve();
import path from 'node:path';
const q = process.argv[2] || '';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DPR || 2) });
await page.goto(srv.url + '/index.html' + '?shot' + (q ? '&q=' + q : ''));
await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
const r = await page.evaluate(() => {
  const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4), t = [];
  for (let i = 0; i < 260; i++) { const a = performance.now(); window.__h.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i >= 20) t.push(performance.now() - a); }
  t.sort((a, b) => a - b);
  return { median: t[t.length >> 1], p95: t[Math.floor(t.length * .95)], dpr: devicePixelRatio, size: [innerWidth, innerHeight] };
});
console.log(JSON.stringify({ quality: q || 'default', ...r }));
await browser.close(); srv.close();

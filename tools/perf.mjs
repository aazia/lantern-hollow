// Frame time benchmark on the real GPU: node tools/perf.mjs [quality] [uw]  (uw = under water, at the dive spot)
// Steps 240 frames at the fixed riverbank camera and syncs the GPU after each one.
// CAMP=N: N standing tents (all shapes and colours) on a grid 3–20 m ahead of the camera, as the server would send them;
// PROPS=old: the pre-Astra tents (?props=old). Reports the frame's total draw calls too.
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';
const srv = await serve();
import path from 'node:path';
const q = process.argv[2] && process.argv[2] !== 'default' ? process.argv[2] : '', UW = process.argv[3] === 'uw';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(process.env.DPR || 2) });
await page.goto(srv.url + '/index.html' + '?shot' + (q ? '&q=' + q : '') + (process.env.PROPS === 'old' ? '&props=old' : ''));
await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
const CAMP = Number(process.env.CAMP || 0);
if (CAMP) {
  await page.evaluate((n) => {
    for (let i = 0; i < 5; i++) window.__h.step(1 / 60, false); // the camera settles at the riverbank first
    const c = window.__h.camera, d = c.getWorldDirection(new c.position.constructor()).setY(0).normalize();
    const shapes = ['ridge', 'dome', 'lean-to'], colours = ['#d8ccb0', '#6a8a5a', '#a85a3a', '#6a4a6a', '#3a7a7a', '#c0903a'];
    window.__h.fakeOnline();
    window.__h.net({ type: 'camps', v: 1, seq: 9, camps: Array.from({ length: n }, (_, i) => {
      const along = 3 + (i % 6) * 3.4, side = (Math.floor(i / 6) - 1.5) * 3.2;
      return { playerId: 'p' + i, name: 'T' + i, tent: { x: c.position.x + d.x * along - d.z * side, z: c.position.z + d.z * along + d.x * side, shape: shapes[i % 3], colour: colours[i % 6] } };
    }) });
  }, CAMP);
  await page.waitForFunction((n) => window.__h.camps().filter((c) => c.drawn).length === n, CAMP, { timeout: 30000 });
}
const r = await page.evaluate((UW) => {
  if (UW) window.__h.dive();
  const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4), t = [], info = window.__h.renderer.info;
  info.autoReset = false;
  let calls = 0;
  for (let i = 0; i < 260; i++) { info.reset(); const a = performance.now(); window.__h.step(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i >= 20) t.push(performance.now() - a); calls = info.render.calls; }
  info.autoReset = true;
  t.sort((a, b) => a - b);
  return { median: t[t.length >> 1], p95: t[Math.floor(t.length * .95)], dpr: devicePixelRatio, size: [innerWidth, innerHeight], tris: info.render.triangles, calls, insideDraws: window.__h.insidesDraws?.() ?? 0 };
}, UW);
console.log(JSON.stringify({ quality: q || 'default', where: UW ? 'reef' : 'riverbank', camp: CAMP, props: process.env.PROPS || 'new', ...r }));
await browser.close(); srv.close();

// P2 (client restructure) proof that nothing changed: screenshots in fixed poses at both qualities, plus an input
// trace (camera position and rotation every frame while keys are pressed), compared with a baseline captured
// before the restructure.
//   node tests/visual/p2/compare.mjs capture   writes tests/visual/p2/baseline/
//   node tests/visual/p2/compare.mjs           compares the current build with the baseline (exit 1 on a change)
// Frames are stepped by hand (?shot freezes the clock), so the world is deterministic.
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { serve } from '../../../tools/server.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.join(DIR, 'baseline');
const OUT = path.join(DIR, 'current');
const capture = process.argv[2] === 'capture';
const dest = capture ? BASE : OUT;
fs.mkdirSync(dest, { recursive: true });

// Poses: [name, setup run in the page]. Each runs after a fresh load and 90 stepped frames.
const POSES = [
  ['riverbank', '() => {}'],
  ['glade', '() => { const [x, z] = __h.pts.DANCE; __h.set(x + 6, z + 6, 0.8, 0.05); }'],
  ['village', '() => { const [x, z] = __h.pts.PLAZA; __h.set(x - 6, z + 5, -0.9, 0.08); }'],
  ['look-up', '() => { __h.set(__h.P.x, __h.P.z, 0.4, 0.9); }'],
  ['dive', '() => { __h.dive(); }'],
  ['reef', '() => { __h.dive(); __h.uwSet(4, 4, 30, 2.2, -0.25); }'],
];
const QUALITIES = ['high', 'low'];

const srv = await serve();
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const errors = [];

async function open(q) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/GPU stall due to ReadPixels/.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${srv.url}/index.html?shot&q=${q}`);
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
  return page;
}
const step = (page, n) =>
  page.evaluate((n) => {
    for (let i = 0; i < n; i++) window.__h.step(1 / 60);
  }, n);
const png = async (page) =>
  Buffer.from(
    (await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'))).split(',')[1],
    'base64',
  );

for (const q of QUALITIES) {
  for (const [name, setup] of POSES) {
    const page = await open(q);
    await page.evaluate(`(${setup})()`);
    await step(page, 90);
    fs.writeFileSync(path.join(dest, `${name}-${q}.png`), await png(page));
    await page.close();
  }
}

// Input trace: the same key presses, frame by frame; camera position + rotation every frame.
{
  const page = await open('high');
  const trace = [];
  const rec = async (n) => {
    for (let i = 0; i < n; i++) {
      await step(page, 1);
      trace.push(
        await page.evaluate(() => {
          const c = window.__h.camera;
          return [c.position.x, c.position.y, c.position.z, c.rotation.x, c.rotation.y, window.__h.mode()];
        }),
      );
    }
  };
  const k = page.keyboard;
  await rec(10);
  await k.down('ArrowUp'); await rec(60);
  await k.down('ShiftLeft'); await rec(40); await k.up('ShiftLeft');
  await k.down('ArrowLeft'); await rec(30); await k.up('ArrowLeft');
  await k.down('ArrowRight'); await rec(15); await k.up('ArrowRight');
  await k.up('ArrowUp'); await rec(5);
  await k.press('ArrowUp'); await rec(1); await k.press('ArrowUp'); await rec(40); // double-tap
  await k.down('Space'); await rec(30); await k.up('Space'); await rec(30);
  await k.down('KeyC'); await rec(30); await k.down('ArrowUp'); await rec(30); await k.up('ArrowUp'); await k.up('KeyC');
  await rec(30);
  // diving switches mode after a real-time fade (setTimeout), so wait it out before recording again
  await k.down('ArrowDown'); await rec(20); await k.up('ArrowDown');
  await page.waitForTimeout(2000);
  await rec(20);
  fs.writeFileSync(path.join(dest, 'trace.json'), JSON.stringify(trace));
  await page.close();
}
await browser.close();
srv.close();

if (errors.length) console.log('console errors:', errors);
if (capture) {
  console.log(`baseline written to ${BASE}`);
  process.exit(errors.length ? 1 : 0);
}

// Compare: pixels differing by more than 2/255 in any channel, as a share of the image.
let failed = errors.length > 0;
for (const f of fs.readdirSync(BASE).filter((f) => f.endsWith('.png')).sort()) {
  const [a, b] = await Promise.all(
    [path.join(BASE, f), path.join(OUT, f)].map((p) => sharp(p).ensureAlpha().raw().toBuffer({ resolveWithObject: true })),
  );
  let diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (
      Math.abs(a.data[i] - b.data[i]) > 2 ||
      Math.abs(a.data[i + 1] - b.data[i + 1]) > 2 ||
      Math.abs(a.data[i + 2] - b.data[i + 2]) > 2
    )
      diff++;
  }
  const share = diff / (a.info.width * a.info.height);
  const ok = a.info.width === b.info.width && share < 0.001;
  if (!ok) failed = true;
  console.log(`${ok ? 'same' : 'DIFF'}  ${f}  ${(share * 100).toFixed(3)}% pixels`);
}
const ta = JSON.parse(fs.readFileSync(path.join(BASE, 'trace.json'), 'utf8'));
const tb = JSON.parse(fs.readFileSync(path.join(OUT, 'trace.json'), 'utf8'));
let worst = 0;
let modes = ta.length === tb.length;
ta.forEach((row, i) =>
  row.forEach((v, j) => {
    if (typeof v === 'number') worst = Math.max(worst, Math.abs(v - (tb[i]?.[j] ?? NaN)) || (tb[i] ? 0 : Infinity));
    else if (v !== tb[i]?.[j]) modes = false;
  }),
);
const traceOk = modes && worst < 1e-6;
if (!traceOk) failed = true;
console.log(`${traceOk ? 'same' : 'DIFF'}  input trace (${ta.length} frames, worst ${worst})`);
process.exit(failed ? 1 : 0);

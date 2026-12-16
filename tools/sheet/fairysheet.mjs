// Renders the images for Simone and Augie's design sheet (docs/contact-sheets/fairies/img) and their draw
// stats: node tools/sheet/fairysheet.mjs [outdir]. A design sheet before modelling (character-sheets/simone.md
// and augie.md): turnarounds, the wings at rest, half open and in flight, a lineup at true size, heads and props, night.
// The wing rest poses are extra bone turns on top of the idle clip (&bones=, creatures.html) until the wing clips exist.
// Prints {stats, errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/fairies/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'fairies-'));
fs.mkdirSync(out, { recursive: true });
const wings = (x, y) => `leftWing:${x}:${y}:0,rightWing:${x}:${-y}:0`;
const FOLD = wings(-1.4, 0.55), HALF = wings(-0.7, 0.2), OPEN = '';
const REST = { simone: HALF, augie: FOLD }; // how each holds them standing: Simone loose and half open, Augie shut tight

const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const stats = {};
async function shot(file, query, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(`${file}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${file}: ${m.text()}`); });
  await p.goto(`${srv.url}/tools/sheet/creatures.html?${query}`);
  await p.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
  if (file === 'lineup' || file.startsWith('turn-')) stats[file] = await p.evaluate(() => window.__stats);
  await p.screenshot({ path: path.join(tmp, file + '.png') });
  await p.close();
  return path.join(tmp, file + '.png');
}
const webp = (src, name, args = []) => execFileSync('magick', [...[].concat(src), ...args, '-quality', '82', path.join(out, name + '.webp')]);

for (const who of ['simone', 'augie']) {
  const turn = [];
  for (const yaw of [0, 35, 90, 180]) turn.push(await shot(`turn-${who}-${yaw}`, `species=${who}&yaw=${yaw}&pitch=4&zoom=0.8&bones=${REST[who]}`, 420, 600));
  webp(turn, `turn-${who}`, ['+append', '-resize', '1600x']);
  const w = [];
  for (const [state, bones] of [['fold', FOLD], ['half', HALF], ['open', OPEN]]) w.push(await shot(`wing-${who}-${state}`, `species=${who}&yaw=150&pitch=10&zoom=0.8&bones=${bones}`, 420, 560));
  w.push(await shot(`wing-${who}-fly`, `species=${who}&anim=hover&t=0.1&yaw=150&pitch=10&zoom=0.8`, 420, 560));
  webp(w, `wings-${who}`, ['+append', '-resize', '1600x']);
  const frames = [];
  for (let k = 0; k < 12; k++) frames.push(await shot(`loop-${who}-${k}`, `species=${who}&anim=hover&yaw=160&pitch=10&zoom=0.8&t=${(k / 48).toFixed(3)}`, 400, 520));
  execFileSync('magick', ['-delay', '8', '-loop', '0', ...frames, '-quality', '80', path.join(out, `fly-${who}.webp`)]);
  webp(await shot(`head-${who}`, `species=${who}&yaw=${who === 'simone' ? 35 : 150}&pitch=8&zoom=1.6&at=0,0.72,0&bones=${REST[who]}`, 560, 560), `head-${who}`);
}
const L = `settler;simone|${REST.simone};augie|${REST.augie};hank;bagel;warden-a|${FOLD}`;
webp(await shot('lineup', `lineup=${L}&yaw=0&pitch=3&zoom=2.1`, 1500, 640), 'lineup');
webp(await shot('lineup-back', `lineup=${L}&yaw=180&pitch=3&zoom=2.1`, 1500, 640), 'lineup-back');
webp(await shot('night', `lineup=simone|${REST.simone};augie|${REST.augie}&yaw=160&pitch=6&zoom=1.1&night`, 900, 640), 'night');
await b.close(); srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ stats, errors }));

// Renders the images for Bagel's contact sheet (docs/contact-sheets/bagel/img) and his draw
// stats: node tools/sheet/bagelsheet.mjs [outdir]. Follows docs/design/character-sheets/bagel.md
// §10: turnaround, signature poses, clips with their props, expressions, a lineup with the
// settler, a goblin and an Upper Years fairy, night lit only by his lantern, and short loops.
// Prints {stats, errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/bagel/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'bagel-'));
fs.mkdirSync(out, { recursive: true });
const B = 'species=bagel';
const FACE = '&t=0.3&yaw=8&pitch=3&zoom=1.7&at=0,1.32,0';
const SIGNATURE = [['lecture', 0.5, ''], ['think', 0.5, ''], ['lean_down', 0.5, '']];
const CLIPS = [
  ['write', 0.4, 'pencil'], ['book_page_turn', 0.5, ''], ['snuff', 0.55, 'snuffbox'], ['cards_deal', 0.3, 'cards'],
  ['keys_unlock', 0.65, ''], ['stove_grumble', 0.4, ''], ['recognise', 0.5, ''], ['stomp_off', 0.25, ''],
];
const EXPR = ['neutral', 'interested', 'sceptical', 'pleased', 'delighted', 'surprised', 'tender', 'hurt'];
const LOOPS = [
  ['loop-walk', `${B}&anim=walk&yaw=40&pitch=6`, 1],
  ['loop-snuff', `${B}&anim=snuff&yaw=25&pitch=6&show=snuffbox`, 1],
  ['loop-recognise', `${B}&anim=recognise&yaw=15&pitch=4`, 1],
];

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
  if (file === 'lineup' || file === 'night') stats[file] = await p.evaluate(() => window.__stats);
  await p.screenshot({ path: path.join(tmp, file + '.png') });
  await p.close();
  return path.join(tmp, file + '.png');
}
const webp = (src, name, args = []) => execFileSync('magick', [...[].concat(src), ...args, '-quality', '82', path.join(out, name + '.webp')]);

const turn = [];
for (const yaw of [0, 35, 90, 180]) turn.push(await shot(`y${yaw}`, `${B}&yaw=${yaw}&pitch=4&zoom=0.75`, 420, 600));
webp(turn, 'turn', ['+append', '-resize', '1600x']);
const sig = [];
for (const [anim, t, show] of SIGNATURE) sig.push(await shot(`sig-${anim}`, `${B}&anim=${anim}&t=${t}&yaw=30&pitch=6&zoom=0.75&show=${show}`, 480, 600));
webp(sig, 'signature', ['+append', '-resize', '1500x']);
const clips = [];
for (const [anim, t, show] of CLIPS) clips.push(await shot(`clip-${anim}`, `${B}&anim=${anim}&t=${t}&yaw=30&pitch=6&zoom=0.75&show=${show}`, 400, 500));
execFileSync('magick', ['montage', ...clips, '-tile', '4x2', '-geometry', '+4+4', '-background', '#0b1820', '-quality', '82', path.join(out, 'clips.webp')]);
const row = [];
for (const e of EXPR) row.push(await shot(`expr-${e}`, `${B}&expr=${e}${FACE}`, 360, 360));
webp(row, 'expr', ['+append', '-resize', '1600x']);
webp(await shot('lineup', 'lineup=settler,goblin-c,bagel,warden-a&yaw=0&pitch=4&zoom=1.3', 1500, 720), 'lineup');
webp(await shot('night', `${B}&yaw=25&pitch=6&zoom=0.75&night&show=lantern.candle`, 700, 700), 'night');
for (const [name, q, tmax] of LOOPS) {
  const frames = [];
  for (let k = 0; k < 12; k++) frames.push(await shot(`${name}-${k}`, `${q}&zoom=0.75&t=${((k / 12) * tmax).toFixed(3)}`, 400, 500));
  execFileSync('magick', ['-delay', '12', '-loop', '0', ...frames, '-quality', '80', path.join(out, name + '.webp')]);
}
await b.close(); srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ stats, errors }));

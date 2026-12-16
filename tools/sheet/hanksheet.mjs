// Renders the images for Hank's contact sheet (docs/contact-sheets/hank/img) and his draw
// stats: node tools/sheet/bagelsheet.mjs [outdir]. Follows docs/design/character-sheets/hank.md
// §9: turnaround, the three signature poses, clips with their props, expressions, a lineup with the
// settler, the three cave goblins and Bagel, night, and short loops.
// Prints {stats, errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/hank/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'hank-'));
fs.mkdirSync(out, { recursive: true });
const B = 'species=hank';
const FACE = '&t=0.3&yaw=8&pitch=3&zoom=1.7&at=0,1.05,0';
const SIGNATURE = [['give_knife', 0.5, 'knife.held'], ['track', 0.7, ''], ['read', 0.3, 'book.huge']];
const CLIPS = [
  ['whittle', 0.3, 'whittle,knife.held'], ['bow_draw', 0.95, 'bow.held'], ['bow_loose', 0.2, 'bow.held'], ['count_moth', 0.5, ''],
  ['slip_away', 0.4, ''], ['butcher', 0.4, 'knife.held'], ['give_knife', 0.8, 'knife.held'], ['walk', 0.3, ''],
];
const EXPR = ['neutral', 'interested', 'sceptical', 'pleased', 'delighted', 'surprised', 'tender', 'hurt'];
const LOOPS = [
  ['loop-walk', `${B}&anim=walk&yaw=40&pitch=6`, 1],
  ['loop-whittle', `${B}&anim=whittle&yaw=30&pitch=8&show=whittle,knife.held`, 1],
  ['loop-bow', `${B}&anim=bow_draw&yaw=60&pitch=6&show=bow.held`, 1],
  ['loop-banjo', `${B}&anim=play_banjo&yaw=25&pitch=10&show=banjo.held`, 0.5],
  ['loop-banjo-stop', `${B}&anim=stop_banjo&yaw=25&pitch=10&show=banjo.held`, 1],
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
webp(await shot('lineup', 'lineup=settler,goblin-a,goblin-b,goblin-c,hank,bagel&yaw=0&pitch=4&zoom=1.3', 1500, 720), 'lineup');
webp(await shot('banjo-back', `${B}&anim=walk&t=0.3&yaw=140&pitch=8&zoom=0.75&show=banjo`, 500, 600), 'banjo-back');
webp(await shot('night', `${B}&yaw=25&pitch=6&zoom=0.75&night`, 700, 700), 'night');
for (const [name, q, tmax] of LOOPS) {
  const frames = [];
  for (let k = 0; k < 12; k++) frames.push(await shot(`${name}-${k}`, `${q}&zoom=0.75&t=${((k / 12) * tmax).toFixed(3)}`, 400, 500));
  execFileSync('magick', ['-delay', '12', '-loop', '0', ...frames, '-quality', '80', path.join(out, name + '.webp')]);
}
await b.close(); srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ stats, errors }));

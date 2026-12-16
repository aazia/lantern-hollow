// Renders the images for the people contact sheet (docs/contact-sheets/biped/img) and their
// draw stats: node tools/sheet/peoplesheet.mjs [outdir]
// Lineup at true size (day and lantern-lit night), a turnaround and key poses per preset, and
// expression rows. Prints {stats, errors} as JSON (stats per preset: draw calls, triangles).
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/biped/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'people-'));
fs.mkdirSync(out, { recursive: true });
const IDS = ['settler', 'goblin-a', 'goblin-b', 'goblin-c', 'warden-a', 'warden-b', 'warden-c'];
const POSES = {
  settler: [['walk', 0.25], ['sit', 0.5], ['think', 0.5], ['wave', 0.3]],
  goblin: [['walk', 0.25], ['talk', 0.3], ['carry', 0.5], ['crouch', 0.5]],
  warden: [['plant', 0.45], ['hover', 0.3], ['dance', 0.25], ['walk', 0.25]],
};
const EXPR = ['neutral', 'interested', 'surprised', 'sceptical', 'pleased', 'delighted', 'hurt', 'tender', 'angry', 'asleep'];
const FACE = { settler: '0,0.68,0', 'goblin-b': '0,0.57,0', 'warden-b': '0,1.62,0' };
// Short loops (animated webp, 12 frames over one loop; tmax = the loop length in the viewer's t, which is 2 s per unit): faces moving, and the wings' idle flutter.
const LOOPS = [
  ['loop-settler-delighted', 'species=settler&expr=delighted&yaw=8&pitch=3&zoom=2.7&at=0,0.66,0', 360, 360, 2.08],
  ['loop-goblin-sceptical', 'species=goblin-b&expr=sceptical&yaw=0&pitch=3&zoom=2.3&at=0,0.53,0', 360, 360, 2.08],
  ['loop-settler-surprised', 'species=settler&expr=surprised&yaw=8&pitch=3&zoom=2.7&at=0,0.66,0', 360, 360, 2.08],
  ['loop-warden-hurt', 'species=warden-b&expr=hurt&yaw=8&pitch=3&zoom=2.7&at=0,1.55,0', 360, 360, 2.08],
  ['loop-warden-wings', 'species=warden-a&anim=idle&yaw=160&pitch=6&night', 480, 560, 0.69],
];

const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
let stats = {};
async function shot(file, query, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(`${file}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${file}: ${m.text()}`); });
  await p.goto(`${srv.url}/tools/sheet/creatures.html?${query}`);
  await p.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
  if (file === 'lineup') stats = await p.evaluate(() => window.__stats);
  await p.screenshot({ path: path.join(tmp, file + '.png') });
  await p.close();
  return path.join(tmp, file + '.png');
}
const webp = (src, name, args = []) => execFileSync('magick', [...[].concat(src), ...args, '-quality', '82', path.join(out, name + '.webp')]);

webp(await shot('lineup', `lineup=${IDS.join(',')}&yaw=0&pitch=5&zoom=2.3`, 1600, 720), 'lineup');
webp(await shot('lineup-night', `lineup=${IDS.join(',')}&yaw=0&pitch=5&zoom=2.3&night`, 1600, 720), 'lineup-night');
for (const id of IDS) {
  const turn = [];
  for (const yaw of [0, 35, 90, 180]) turn.push(await shot(`${id}-y${yaw}`, `species=${id}&yaw=${yaw}&pitch=6`, 420, 560));
  webp(turn, `${id}-turn`, ['+append', '-resize', '1400x']);
  const kind = id.split('-')[0], poses = [];
  for (const [anim, t] of POSES[kind]) poses.push(await shot(`${id}-${anim}`, `species=${id}&anim=${anim}&t=${t}&yaw=30&pitch=8`, 420, 560));
  webp(poses, `${id}-poses`, ['+append', '-resize', '1400x']);
}
for (const [id, at] of Object.entries(FACE)) {
  const row = [];
  for (const e of EXPR) row.push(await shot(`${id}-${e}`, `species=${id}&expr=${e}&t=0.3&yaw=8&pitch=3&zoom=2.2&at=${at}`, 360, 360));
  webp(row, `${id}-expr`, ['+append', '-resize', '1600x']);
}
for (const [name, q, w, h, tmax] of LOOPS) {
  const frames = [];
  for (let k = 0; k < 12; k++) frames.push(await shot(`${name}-${k}`, `${q}&t=${((k / 12) * tmax).toFixed(3)}`, w, h));
  execFileSync('magick', ['-delay', '12', '-loop', '0', ...frames, '-quality', '80', path.join(out, name + '.webp')]);
}
await b.close(); srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ stats, errors }));

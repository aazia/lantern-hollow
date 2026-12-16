// Renders the images for the tents contact sheet (docs/contact-sheets/tents/img) and their draw
// stats: node tools/sheet/tentsheet.mjs [outdir]. Bundles src/world/tents.ts for the viewer
// (tools/sheet/tents.html) first and removes the bundle after. Prints {stats, errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/tents/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'tents-'));
fs.mkdirSync(out, { recursive: true });
const BUNDLE = 'tools/sheet/_tents.js';
esbuild.buildSync({ entryPoints: ['src/world/tents.ts'], bundle: true, format: 'esm', external: ['three'], outfile: BUNDLE, logLevel: 'warning' });
const CANVAS = ['#d8ccb0', '#6a8a5a', '#a85a3a', '#6a4a6a', '#3a7a7a', '#c0903a'];
const SHAPES = ['ridge', 'dome', 'lean-to'];
const enc = (s) => s.replaceAll('#', '%23');
const all = SHAPES.flatMap((s) => CANVAS.map((c) => `${s}:${c}`)).join(',');
const trio = (lit) => SHAPES.map((s, i) => `${s}:${CANVAS[i + 3]}${lit ? ':lit' : ''}`).join(',');
const camp = Array.from({ length: 20 }, (_, i) => `${SHAPES[i % 3]}:${CANVAS[i % 6]}${i % 4 === 0 ? ':lit' : ''}`).join(',');
const SHOTS = [
  ['grid', `tents=${all}&cols=6&yaw=18&pitch=24&zoom=1.25`, 1600, 900],
  ['dusk', `tents=${trio(true)}&dusk&yaw=20&pitch=12&zoom=1.7`, 1500, 600],
  ['night-lit', `tents=${trio(true)}&night&yaw=20&pitch=12&zoom=1.7`, 1500, 600],
  ['night-dark', `tents=${trio(false)}&night&yaw=20&pitch=12&zoom=1.7`, 1500, 600],
  ['scale-settler', `tents=ridge:#d8ccb0&with=settler&yaw=30&pitch=10&zoom=1.4`, 700, 560],
  ['scale-bagel', `tents=dome:#6a4a6a&with=bagel&scale=1.7&yaw=35&pitch=10&zoom=2.2&at=0.6,0.8,0.3`, 700, 560],
  ['claim-valid', `tents=ridge:#d8ccb0&meadow&claim=valid&zoom=1.05&pitch=32`, 700, 560],
  ['claim-invalid', `tents=ridge:#d8ccb0&meadow&claim=invalid&zoom=1.05&pitch=32`, 700, 560],
  ['claim-marker', `tents=ridge:#a85a3a&meadow&marker&zoom=1.05&pitch=32`, 700, 560],
  ['claim-dawn', `tents=ridge:#a85a3a&meadow&clear&zoom=.48&pitch=32`, 700, 560],
  ['camp', `tents=${camp}&cols=5&night&yaw=15&pitch=26&zoom=1.1`, 1600, 900],
];

const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
const stats = {};
const shots = {};
for (const [name, query, w, h] of SHOTS) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await p.goto(`${srv.url}/tools/sheet/tents.html?${enc(query)}`);
  await p.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
  stats[name] = await p.evaluate(() => window.__stats);
  shots[name] = path.join(tmp, name + '.png');
  await p.screenshot({ path: shots[name] });
  await p.close();
}
const webp = (src, name, args = []) => execFileSync('magick', [...[].concat(src), ...args, '-quality', '82', path.join(out, name + '.webp')]);
for (const n of ['grid', 'dusk', 'night-lit', 'night-dark', 'camp']) webp(shots[n], n, ['-resize', '1500x']);
webp([shots['scale-settler'], shots['scale-bagel']], 'scale', ['+append', '-resize', '1400x']);
webp([shots['claim-valid'], shots['claim-invalid'], shots['claim-marker'], shots['claim-dawn']], 'claim', ['+append', '-resize', '1600x']);
await b.close(); srv.close();
fs.rmSync(tmp, { recursive: true, force: true });
fs.rmSync(BUNDLE, { force: true });
console.log(JSON.stringify({ stats: { one: stats['scale-settler'], camp: stats.camp }, errors }));

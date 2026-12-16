// Renders the images for the colour forms contact sheet (docs/contact-sheets/forms/img) and their draw stats:
// node tools/sheet/forms-sheet.mjs, then node tools/sheet/formsheet.mjs [outdir]. Prints {stats, errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/forms/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'forms-'));
fs.mkdirSync(out, { recursive: true });
// [file, query, width, height]
const SHOTS = [
  ['burrowling', 'set=burrowling&yaw=20', 1500, 420],
  ['capcrab', 'set=capcrab&yaw=20', 1500, 420],
  ['gillfinch', 'set=gillfinch&yaw=20', 1500, 420],
  ['lampwing', 'set=lampwing&yaw=20', 1500, 420],
  ['lunamoth', 'set=lunamoth&yaw=20', 1500, 420],
  ['mossback', 'set=mossback&yaw=20', 1500, 420],
  ['petalfish', 'set=petalfish&yaw=20', 1500, 420],
  ['puffhopper', 'set=puffhopper&yaw=20', 1500, 420],
  ['tallowslug', 'set=tallowslug&yaw=20', 1500, 420],
  ['thistlehound', 'set=thistlehound&yaw=20', 1500, 420],
  ['veilwing', 'set=veilwing&yaw=20', 1500, 420],
  ['whistlewhorl', 'set=whistlewhorl&yaw=20', 1500, 420],
  ['night', 'set=lampwing&yaw=20&night', 1500, 420],
  ['night-thistlehound', 'set=thistlehound&yaw=20&night', 1500, 420],
  ['seasons', 'set=seasons&yaw=20', 900, 460],
  ['broods', 'set=broods&yaw=0', 1200, 520],
  ['whorlage', 'set=whorlage&yaw=20', 1300, 420],
  ['mossage', 'set=mossage&yaw=20', 1300, 420],
  ['flock', 'set=flock&yaw=20&nolabels', 1500, 760],
];
const STATS = ['flock'];

const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [], stats = {};
async function shot(file, query, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(`${file}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${file}: ${m.text()}`); });
  await p.goto(`${srv.url}/tools/sheet/individuals.html?data=./forms-sheet.json&${query}`);
  await p.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
  const s = await p.evaluate(() => window.__stats);
  await p.screenshot({ path: path.join(tmp, file + '.png') });
  await p.close();
  return s;
}
try {
  for (const [file, q, w, h] of SHOTS) {
    const s = await shot(file, q, w, h);
    // trim the empty background around the creatures, keeping a margin
    execFileSync('magick', [path.join(tmp, file + '.png'), '-fuzz', '7%', '-trim', '+repage', '-bordercolor', '#0b1c26', '-border', '28', '-quality', '86', path.join(out, file + '.webp')]);
    if (STATS.includes(file)) stats[file] = { individuals: s, plain: await shot(file + '-plain', q + '&plain&nolabels', 600, 400) };
  }
} finally {
  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(JSON.stringify({ stats, errors }));

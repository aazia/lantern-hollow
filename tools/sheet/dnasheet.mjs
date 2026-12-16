// Renders the images for the creature DNA contact sheet (docs/contact-sheets/dna/img) and their
// draw stats: node tools/sheet/dnasheet.mjs [outdir]. Run npx tsx tools/sheet/dna-sheet.ts first
// (it writes the individuals from the sim). Each set is drawn with its DNA and again "plain"
// (the species N times), so the stats show what individuals cost. Prints {stats, errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/dna/img');
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'dna-'));
fs.mkdirSync(out, { recursive: true });
// [file, query, width, height]
const SHOTS = [
  ['founders', 'set=founders', 1500, 820],
  ['founders-night', 'set=founders&night', 1500, 820],
  ['family', 'set=family', 1500, 1000],
  ['extremes', 'set=extremes', 1500, 820],
  ['moths', 'set=moths&yaw=0', 1300, 900],
  ['oddeyes', 'set=oddeyes&yaw=-20&zoom=1.3', 1200, 620],
  ['moth-faces', 'set=mothfaces&yaw=0&zoom=1.05', 1500, 520],
];
const STATS = ['founders', 'moths'];

const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [], stats = {};
async function shot(file, query, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => errors.push(`${file}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${file}: ${m.text()}`); });
  await p.goto(`${srv.url}/tools/sheet/individuals.html?${query}`);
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

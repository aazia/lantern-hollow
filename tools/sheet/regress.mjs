// Visual regression for creature presets: renders every content/creatures/*.json preset in the
// viewer and compares it with the stored baseline (tests/visual/creatures/<id>.png).
//   node tools/sheet/regress.mjs           compare (exit 1 if any preset differs too much)
//   node tools/sheet/regress.mjs --update  store new baselines (after an intended change)
// Tolerance: mean colour error (RMSE, 0..1). Rebuilt kits re-bake with a little sampling
// noise, so a small error is normal; a broken part or colour is far above it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = path.join(ROOT, 'tests/visual/creatures');
const OUT = path.join(ROOT, 'test-results/visual-creatures');
const TOL = 0.04;
const update = process.argv.includes('--update');
const ids = fs.readdirSync(path.join(ROOT, 'content/creatures')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const water = (id) => JSON.parse(fs.readFileSync(path.join(ROOT, 'content/creatures', id + '.json'), 'utf8')).plan === 'swimmer';
const dir = update ? BASE : OUT;
fs.mkdirSync(dir, { recursive: true });
execFileSync('node', [path.join(ROOT, 'tools/sheet/shootcreatures.mjs'), dir, ...ids.map((id) => `${id}|species=${id}${water(id) ? '&water=1' : ''}`)], { stdio: 'inherit' });
if (update) { console.log(`baselines stored for ${ids.length} presets in ${path.relative(ROOT, BASE)}`); process.exit(0); }
let bad = 0;
for (const id of ids) {
  const a = path.join(BASE, id + '.png'), b = path.join(OUT, id + '.png');
  if (!fs.existsSync(a)) { console.log(`NEW   ${id} (no baseline; run with --update)`); continue; }
  let err;
  try { execFileSync('magick', ['compare', '-metric', 'RMSE', a, b, path.join(OUT, id + '-diff.png')], { stdio: 'pipe' }); err = 0; }
  catch (e) { err = parseFloat(/\(([\d.e-]+)\)/.exec(String(e.stderr))?.[1] ?? '1'); }
  const ok = err <= TOL;
  if (!ok) bad++;
  console.log(`${ok ? 'ok   ' : 'DIFF '} ${id.padEnd(14)} ${err.toFixed(4)}`);
}
console.log(bad ? `${bad} preset(s) changed beyond ${TOL}; diffs in ${path.relative(ROOT, OUT)}` : 'all presets match');
process.exit(bad ? 1 : 0);

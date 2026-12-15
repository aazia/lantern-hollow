// One build command for every asset (engineering §19.11). Reads assets/manifest.json.
//   node tools/assets/build.mjs            build what changed (all assets)
//   node tools/assets/build.mjs kit-slug   build these (and nothing they depend on unless changed)
//   node tools/assets/build.mjs --force …  rebuild even if unchanged
//   node tools/assets/build.mjs --check    only check licences, budgets and generated files (CI)
// An asset rebuilds when the hash of its command + input files differs from the last good
// build (tools/assets/.cache/<id>.hash). Independent assets build in parallel (`after` orders them).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { ROOT, glbJson } from './kits.mjs';

const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8'));
const CACHE = path.join(ROOT, 'tools/assets/.cache');
const PARALLEL = 3;  // Blender bakes are heavy; three at once keeps a laptop usable
const args = process.argv.slice(2), force = args.includes('--force'), checkOnly = args.includes('--check');
const wanted = args.filter((a) => !a.startsWith('--'));

/** Fill in what a kit implies, so a body plan is one line in the manifest. */
function expand(a) {
  if (a.kind !== 'kit') return a;
  return { after: ['tex-creatures'], ...a, blender: `tools/blender/plans/${a.plan}.py`,
    args: ['assets/src/models/creatures', 'assets/src/textures/creatures'],
    inputs: [`tools/blender/plans/${a.plan}.py`, 'tools/blender/lh/*.py', ...(a.inputs || [])],
    outputs: [`assets/src/models/creatures/kit-${a.plan}.glb`] };
}
const assets = M.assets.map(expand);
const byId = Object.fromEntries(assets.map((a) => [a.id, a]));

const files = (globs) => [...new Set(globs.flatMap((g) => fs.globSync(g, { cwd: ROOT })))].sort();
function hashOf(a) {
  const h = crypto.createHash('sha256').update(JSON.stringify([a.run, a.blender, a.args]));
  for (const f of files(a.inputs || [])) h.update(f).update(fs.readFileSync(path.join(ROOT, f)));
  return h.digest('hex').slice(0, 16);
}
const stamp = (a) => path.join(CACHE, a.id + '.hash');
const fresh = (a) => !force && fs.existsSync(stamp(a)) && fs.readFileSync(stamp(a), 'utf8') === hashOf(a) &&
  (a.outputs || []).every((o) => fs.existsSync(path.join(ROOT, o)));

function run(a) {
  const [cmd, ...rest] = a.blender ? ['blender', '-b', '--python-exit-code', '1', '-P', a.blender, '--', ...a.args] : a.run;
  return new Promise((resolve) => {
    const p = spawn(cmd, rest, { cwd: ROOT });
    let out = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
}

/** Problems with what an asset produced: triangle budgets from Blender's EXPORTED lines. */
function checkBudget(a, out) {
  const cap = a.budget?.tris ?? M.budgets[a.kind]?.tris;
  const errs = [];
  for (const m of out.matchAll(/^EXPORTED (\S+) tris (\d+)/gm)) {
    if (cap && +m[2] > cap) errs.push(`${path.relative(ROOT, m[1])}: ${m[2]} triangles, budget ${cap}`);
  }
  if (/Traceback|Error:/.test(out) && !/EXPORTED/.test(out)) errs.push('builder failed:\n' + out.split('\n').filter((l) => /Error|Traceback|line \d/.test(l)).join('\n'));
  return errs;
}

/** Every downloaded model has a licence record we allow, and a CREDITS.md line. */
export function checkDownloads() {
  const d = M.downloads, errs = [];
  const recs = JSON.parse(fs.readFileSync(path.join(ROOT, d.records), 'utf8'));
  const credits = fs.readFileSync(path.join(ROOT, 'CREDITS.md'), 'utf8');
  const folders = fs.readdirSync(path.join(ROOT, d.dir), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  for (const f of folders) {
    const r = recs.find((x) => x.slug === f);
    if (!r) { errs.push(`${d.dir}/${f}: no record in ${d.records}`); continue; }
    if (!d.allowedLicences.includes(r.lic)) errs.push(`${f}: licence "${r.lic}" is not allowed`);
    if (!credits.includes(`(\`${f}\`)`)) errs.push(`${f}: missing from CREDITS.md`);
  }
  return errs;
}

/** Kit budgets, read from the kit files themselves (for --check, where nothing is rebuilt). */
function checkKitFiles() {
  const errs = [], cap = M.budgets.kit.tris;
  for (const a of assets.filter((x) => x.kind === 'kit')) {
    const f = path.join(ROOT, a.outputs[0]);
    if (!fs.existsSync(f)) { errs.push(`${a.outputs[0]} is not built`); continue; }
    const j = glbJson(f);
    let tris = 0;
    for (const m of j.meshes) for (const p of m.primitives) tris += (p.indices !== undefined ? j.accessors[p.indices].count : j.accessors[p.attributes.POSITION].count) / 3;
    if (tris > (a.budget?.tris ?? cap)) errs.push(`${a.outputs[0]}: ${tris} triangles, budget ${a.budget?.tris ?? cap}`);
  }
  return errs;
}

async function main() {
  const errs = [...checkDownloads()];
  if (checkOnly) {
    errs.push(...checkKitFiles());
    const g = await run({ run: ['node', 'tools/assets/kits.mjs', '--check'] });
    if (g.code) errs.push(g.out.trim());
    if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
    console.log('assets ok: licences, kit budgets, generated plans');
    return;
  }
  for (const id of wanted) if (!byId[id]) { console.error(`unknown asset ${id} (see assets/manifest.json)`); process.exit(1); }
  const todo = new Set((wanted.length ? wanted : assets.map((a) => a.id)));
  const done = new Set(assets.map((a) => a.id).filter((id) => !todo.has(id)));
  const running = new Map();
  const ready = () => [...todo].filter((id) => !running.has(id) && (byId[id].after || []).every((d) => done.has(d)));
  let rebuilt = 0;
  while (todo.size) {
    for (const id of ready().slice(0, PARALLEL - running.size)) {
      const a = byId[id];
      if (fresh(a)) { todo.delete(id); done.add(id); console.log(`  up to date  ${id}`); continue; }
      console.log(`  building    ${id}`);
      running.set(id, run(a).then((r) => ({ id, ...r })));
    }
    if (!running.size) {
      if (todo.size && !ready().length) { console.error('stuck: check "after" in assets/manifest.json for', [...todo]); process.exit(1); }
      continue;
    }
    const r = await Promise.race(running.values());
    running.delete(r.id); todo.delete(r.id); done.add(r.id);
    const a = byId[r.id], bad = r.code ? [`exit ${r.code}\n${r.out.slice(-1500)}`] : checkBudget(a, r.out);
    if (bad.length) { errs.push(...bad.map((e) => `${r.id}: ${e}`)); console.error(`  FAILED      ${r.id}`); continue; }
    fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(stamp(a), hashOf(a));
    rebuilt++;
    console.log(`  built       ${r.id}${(r.out.match(/^EXPORTED .*$/gm) || []).map((l) => '\n              ' + l.replace(ROOT + '/', '')).join('')}`);
  }
  if (errs.length) { console.error('\n' + errs.join('\n')); process.exit(1); }
  console.log(`${rebuilt} rebuilt, budgets and licences ok`);
}
main();

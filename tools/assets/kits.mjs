// Kit descriptors: what each body plan actually offers, read from the built kit itself
// (assets/src/models/creatures/kit-<plan>.glb: extras.kit + 'part:' / 'coat:' / 'layer:' node
// names), merged with the hand-written plan data in content/plans/<plan>.json (random-species
// recipes, size range, starting clips), and written to src/creatures/plans.gen.js.
//
// So the schema, the variant code and the viewer always match what Blender built: nobody keeps
// a second list of parts, sockets or morphs by hand.
//   node tools/assets/kits.mjs          regenerate src/creatures/plans.gen.js
//   node tools/assets/kits.mjs --check  exit 1 if it is stale or a recipe names something the kit lacks
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const KITS = path.join(ROOT, 'assets/src/models/creatures');
const PLANS = path.join(ROOT, 'content/plans');
const OUT = path.join(ROOT, 'src/creatures/plans.gen.js');

/** The glTF JSON chunk of a .glb file. */
export function glbJson(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
}

/** Socket base name: mirrored pairs (eyeAL/eyeAR) and numbered rows (foot0L) share one name. */
const socketBase = (s) => s.replace(/\d*[LR]$/, '');
const uniq = (a) => [...new Set(a)];

/** What a kit offers, from the file itself. */
export function describeKit(file) {
  const j = glbJson(file);
  const holder = j.nodes.find((n) => n.extras?.kit);
  if (!holder) throw new Error(`${file}: no extras.kit (built by tools/blender/lh/plan.py?)`);
  const kit = typeof holder.extras.kit === 'string' ? JSON.parse(holder.extras.kit) : holder.extras.kit;
  const names = j.nodes.map((n) => n.name || '');
  const after = (prefix) => uniq(names.filter((n) => n.startsWith(prefix)).map((n) => n.slice(prefix.length).split(/[@:]/)[0])).sort();
  return {
    plan: kit.plan,
    morphs: kit.morphs,
    coats: after('coat:'),
    layers: after('layer:'),
    clothes: after('cloth:'),
    hair: after('hair:'),
    parts: after('part:'),
    sockets: uniq(Object.keys(kit.sockets).map(socketBase)),
    clips: kit.clips,
    neutralLength: kit.neutralLength ?? 1,
    legs: kit.legs ?? 0,
    flies: !!kit.flies,
    swims: !!kit.swims,
    ...(kit.faceBones ? { faceBones: kit.faceBones } : {}),
  };
}

/** Problems in hand-written plan data, checked against what the kit offers. */
export function checkPlanData(d, data) {
  const errs = [];
  for (const r of data.partRecipes || []) {
    for (const t of r.types) if (!d.parts.includes(t)) errs.push(`part recipe ${t} is not in kit-${d.plan}`);
    if (!d.sockets.includes(socketBase(r.socket))) errs.push(`part recipe socket ${r.socket} is not in kit-${d.plan}`);
  }
  for (const l of data.layerRecipes || []) if (!d.layers.includes(l.type)) errs.push(`layer recipe ${l.type} is not in kit-${d.plan}`);
  for (const c of data.startClips || []) if (!d.clips.includes(c)) errs.push(`clip ${c} is not in kit-${d.plan}`);
  // modeClips: the clip for each server creature mode (src/sim/creatures.ts Mode; content/plans/index.json modes)
  for (const [m, c] of Object.entries(data.modeClips || {})) if (!d.clips.includes(c)) errs.push(`modeClips.${m}: clip ${c} is not in kit-${d.plan}`);
  if (data.goneClip !== undefined && !d.clips.includes(data.goneClip)) errs.push(`goneClip ${data.goneClip} is not in kit-${d.plan}`);
  if (data.buildMorph !== undefined && !d.morphs.includes(data.buildMorph)) errs.push(`buildMorph ${data.buildMorph} is not a morph of kit-${d.plan}`);
  return errs;
}

/** Every plan in content/plans/index.json: kit descriptor + plan data, in registry order. */
export function buildPlans() {
  const plans = {}, errs = [];
  const order = JSON.parse(fs.readFileSync(path.join(PLANS, 'index.json'), 'utf8')).plans;
  const built = fs.readdirSync(KITS).filter((f) => /^kit-[a-z]+\.glb$/.test(f)).map((f) => f.slice(4, -4));
  for (const b of built) if (!order.includes(b)) errs.push(`kit-${b}.glb is built but not listed in content/plans/index.json`);
  for (const name of order) {
    const kitFile = path.join(KITS, `kit-${name}.glb`), dataFile = path.join(PLANS, `${name}.json`);
    if (!fs.existsSync(kitFile)) { errs.push(`${name}: kit-${name}.glb is not built (tools/blender/plans/${name}.py)`); continue; }
    if (!fs.existsSync(dataFile)) { errs.push(`${name}: content/plans/${name}.json is missing`); continue; }
    const d = describeKit(kitFile);
    if (d.plan !== name) errs.push(`kit-${name}.glb says its plan is ${d.plan}`);
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    errs.push(...checkPlanData(d, data).map((e) => `${name}: ${e}`));
    const { plan, ...offers } = d;
    plans[name] = { ...offers, ...data };
  }
  return { plans, errs };
}

/** Arrays of plain values on one line: the file stays short enough to read in a review. */
const compact = (json) => json.replace(/\[\s+([^[\]{}]*?)\s+\]/g, (m, inner) => `[${inner.split(/,\s+/).join(', ')}]`);

export function render(plans) {
  return `// GENERATED by tools/assets/kits.mjs from the built kits (assets/src/models/creatures/kit-*.glb)
// and content/plans/*.json. Do not edit: change the plan or its data, then run
//   node tools/assets/kits.mjs
export const PLANS = ${compact(JSON.stringify(plans, null, 2))};
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { plans, errs } = buildPlans();
  if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
  const text = render(plans);
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (cur !== text) { console.error('src/creatures/plans.gen.js is stale: run node tools/assets/kits.mjs'); process.exit(1); }
    console.log(`plans ok (${Object.keys(plans).join(', ')})`);
  } else {
    fs.writeFileSync(OUT, text);
    console.log(`wrote ${path.relative(ROOT, OUT)} (${Object.keys(plans).join(', ')})`);
  }
}

// Ecosystem variants and brand-new species, from seeds (survival.md §16.4, living-npcs §14.13).
// Deterministic: the same parent + seed always gives the same creature, so the server
// stores only { parent, seed } (or the genome) and every client builds the same thing.
// Everything returned goes through sanitizeGenome, so it is always valid and in budget.
import { sanitizeGenome, PLANS, LIMITS } from './schema.js';
import { TIERS, tier as tierN } from './ecosystem.js';

/** sfc32, the same generator the sim uses (src/sim/rng.ts on the server branch). */
export function rngFrom(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  const s = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  let a = s(), b = s(), c = s(), d = s();
  const next = () => { a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0; let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 12; i++) next();
  return { next, range: (lo, hi) => lo + (hi - lo) * next(), int: (n) => Math.floor(next() * n), pick: (arr) => arr[Math.floor(next() * arr.length)] };
}

// colour helpers (HSL shifts keep variants in the painted palette's family)
function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function hslToHex([h, s, l]) {
  s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
const shift = (hex, dh, ds = 0, dl = 0) => { if (!hex) return hex; const [h, s, l] = hexToHsl(hex); return hslToHex([(h + dh + 360) % 360, s + ds, l + dl]); };

/** Tier 0 limits (the hollow asleep): colour morph, size ±15%, pattern, small proportion shifts. */
export const VARIANT_LIMITS = TIERS[0];

/** An ecosystem variant of a species (survival.md §16.4). How bold it may be depends on the
 *  variant tier (content/rules/ecosystem.json), which opens with the town's awakening
 *  (tierFor in src/creatures/ecosystem.js): tier 0 shifts colour, size, proportions and pattern;
 *  later tiers may also gain, lose or swap parts, change the coat, blend with a mate of the same
 *  body plan (hybrids) or become a brand-new species on the parent's body plan.
 *  t: a tier number or a limits object; mate: a second genome for hybrids. */
export function variant(parentIn, seed, t = 0, { mate = null } = {}) {
  const L = typeof t === 'number' ? tierN(t) : { ...TIERS[0], ...t };
  const p = sanitizeGenome(parentIn), r = rngFrom(`${p.id}:${seed}`);
  let g = structuredClone(p);
  g.id = `${p.id}-v${String(seed).replace(/[^a-z0-9]/gi, '').slice(0, 12)}`;
  g.parent = p.id;
  g.name = p.name; // the town names variants; the default is the parent's name
  // tier 0 draws: their order is fixed (the same parent + seed must keep giving the same variant)
  const dh = r.range(-L.hue, L.hue);
  for (const k of Object.keys(g.palette)) if (g.palette[k] && k !== 'eye') g.palette[k] = shift(g.palette[k], dh * (k === 'glow' ? .4 : 1), r.range(-.06, .06), r.range(-.04, .04));
  g.size = p.size * (1 + r.range(-L.size, L.size));
  for (const k of Object.keys(g.morphs)) g.morphs[k] = p.morphs[k] + r.range(-L.morph, L.morph);
  g.pattern.scale = p.pattern.scale * (1 + r.range(-L.patternScale, L.patternScale));
  if (r.next() < L.patternChange) g.pattern.type = r.pick(['stripes', 'spots', 'rosettes', 'bands', 'freckles']);
  for (const part of g.parts) part.scale *= 1 + r.range(-L.partScale, L.partScale);
  // bolder changes: each draws only when its tier allows it
  if (L.partChanges) changeParts(g, r, L.partChanges);
  if (L.coatChange && r.next() < L.coatChange) changeCoat(g, r);
  if (L.hybrid && mate && sanitizeGenome(mate).plan === g.plan && r.next() < L.hybrid) blend(g, sanitizeGenome(mate), r);
  if (L.newSpecies && r.next() < L.newSpecies) {
    const n = randomGenome(`${p.id}:${seed}`, p.plan);
    g = { ...n, id: g.id, parent: p.id, name: p.name, ecology: p.ecology, population: p.population };
    if (!g.parts.some((x) => isEye(x.type))) g.parts.push(...p.parts.filter((x) => isEye(x.type)));  // variants keep their eyes
  }
  g.tier = L.tier ?? 0;
  return sanitizeGenome(g);
}

const isEye = (type) => type.startsWith('eye.');

/** Gain, lose or swap up to n parts, drawn from the body plan's recipes (content/plans). */
function changeParts(g, r, n) {
  const recipes = PLANS[g.plan].partRecipes;
  for (let i = 1 + r.int(n); i > 0; i--) {
    const act = r.pick(['gain', 'lose', 'swap']);
    if (act === 'gain') {
      const free = recipes.filter((rec) => !g.parts.some((x) => x.socket === rec.socket) && !(rec.unlessSocketUsed && g.parts.some((x) => x.socket === rec.unlessSocketUsed)));
      if (!free.length) continue;
      const rec = r.pick(free);
      g.parts.push({ type: r.pick(rec.types), socket: rec.socket, scale: r.range(...rec.scale), mirror: rec.mirror !== false });
    } else if (act === 'lose') {
      const loose = g.parts.filter((x) => !isEye(x.type));  // creatures keep their eyes
      if (loose.length) g.parts.splice(g.parts.indexOf(r.pick(loose)), 1);
    } else {
      const part = g.parts.length ? r.pick(g.parts) : null;
      const other = part && recipes.filter((rec) => rec.socket === part.socket).flatMap((rec) => rec.types)
        .filter((x) => x !== part.type && isEye(x) === isEye(part.type));  // an eye only becomes another kind of eye
      if (other?.length) part.type = r.pick(other);
    }
  }
}

/** Grow, shed or change the coat (to another the kit offers). */
function changeCoat(g, r) {
  const coats = PLANS[g.plan].coats;
  if (!coats.length) return;
  if (g.coats.length && r.next() < .4) g.coats = [];
  else g.coats = [{ type: r.pick(coats), density: r.range(.5, 1), length: r.range(.7, 1.4) }];
}

/** A hybrid: the mate's share k of proportions, size, colours and pattern, plus up to two of
 *  its parts on sockets the variant leaves free. Same body plan only. */
function blend(g, m, r) {
  const k = r.range(.3, .7);
  for (const key of Object.keys(g.morphs)) g.morphs[key] += (m.morphs[key] - g.morphs[key]) * k;
  g.size += (m.size - g.size) * k;
  for (const key of Object.keys(g.palette)) if (m.palette[key] && r.next() < k) g.palette[key] = m.palette[key];
  if (r.next() < k) g.pattern = { ...m.pattern };
  for (const part of m.parts.filter((x) => !g.parts.some((y) => y.socket === x.socket)).slice(0, 2)) g.parts.push({ ...part });
  g.mate = m.id;
}

/** Plans wild species can have (not bipeds: people are designed, never rolled). */
export const WILD_PLANS = Object.keys(PLANS).filter((k) => PLANS[k].wild !== false);

/** A never-before-seen species (any wild body plan unless one is given): what a manifestation
 *  or a wild mutation spawns. Always valid and within budget. */
export function randomGenome(seed, plan) {
  const r0 = rngFrom(`plan:${seed}`);
  plan = PLANS[plan] ? plan : r0.pick(WILD_PLANS);
  const r = rngFrom(`new:${plan}:${seed}`), P = PLANS[plan];
  const morphs = {}; for (const m of P.morphs) morphs[m] = r.range(-.9, 1);
  const hue = r.range(0, 360), hue2 = (hue + r.pick([30, 150, 180, 210, -40])) % 360;
  const palette = {
    back: hslToHex([hue, r.range(.25, .6), r.range(.18, .45)]), belly: hslToHex([(hue + 20) % 360, r.range(.2, .5), r.range(.6, .82)]),
    pattern: hslToHex([hue, r.range(.3, .6), r.range(.08, .25)]), accent: hslToHex([hue2, r.range(.4, .7), r.range(.35, .55)]),
    coat: hslToHex([r.pick([hue, hue2, 100]), r.range(.3, .6), r.range(.3, .5)]), glow: hslToHex([r.pick([30, 40, 180, 280, 320]), .9, .65]),
    glow2: hslToHex([r.pick([40, 170, 190, 300]), .9, .68]),
  };
  const parts = [];
  // recipes live in content/plans/<plan>.json; the order of random draws below is part of the
  // contract (the same seed must keep giving the same species), so add new draws at the end
  for (const rec of P.partRecipes) {
    if (r.next() >= rec.chance) continue;
    const type = r.pick(rec.types);
    if (rec.unlessSocketUsed && parts.some((p) => p.socket === rec.unlessSocketUsed)) continue;
    parts.push({ type, socket: rec.socket, scale: r.range(...rec.scale), mirror: rec.mirror !== false });
  }
  const coats = P.coats.length && r.next() < P.coatChance ? [{ type: r.pick(P.coats), density: r.range(.5, 1), length: r.range(.7, 1.4) }] : [];
  const draw = (v) => (Array.isArray(v) ? r.range(...v) : v);
  const layers = [];
  for (const rec of P.layerRecipes) if (r.next() < rec.chance) layers.push({ type: rec.type, density: draw(rec.density), length: draw(rec.length) });
  return sanitizeGenome({
    id: `new-${plan}-${String(seed).replace(/[^a-z0-9]/gi, '').slice(0, 16)}`, name: 'Unnamed', plan,
    size: r.range(...P.size), morphs, palette, parts, coats, layers,
    pattern: { type: r.pick(['none', 'stripes', 'spots', 'rosettes', 'bands', 'freckles']), scale: r.range(2, 6), contrast: r.range(.2, .7) },
    glow: { strength: r.range(.2, 1) }, anim: { speed: r.range(.7, 1.3), default: r.pick(P.startClips) },
  });
}

/** §14.13 spawn_species / ecosystem variants enter here: validate, clamp, give a fresh id. */
export function spawnSpecies(genome, existingIds = new Set()) {
  const g = sanitizeGenome(genome);
  let id = g.id, n = 2;
  while (existingIds.has(id)) id = `${g.id}-${n++}`;
  return { ...g, id };
}

export { LIMITS };

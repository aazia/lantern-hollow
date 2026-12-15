// Ecosystem variants and brand-new species, from seeds (survival.md §16.4, living-npcs §14.13).
// Deterministic: the same parent + seed always gives the same creature, so the server
// stores only { parent, seed } (or the genome) and every client builds the same thing.
// Everything returned goes through sanitizeGenome, so it is always valid and in budget.
import { sanitizeGenome, PLANS, LIMITS } from './schema.js';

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

/** Small variant of a species: colour morph, size ±15%, pattern, small proportion shifts. */
export const VARIANT_LIMITS = { hue: 25, size: .15, morph: .2, patternScale: .3 };

export function variant(parentIn, seed, limits = VARIANT_LIMITS) {
  const p = sanitizeGenome(parentIn), r = rngFrom(`${p.id}:${seed}`);
  const g = structuredClone(p);
  g.id = `${p.id}-v${String(seed).replace(/[^a-z0-9]/gi, '').slice(0, 12)}`;
  g.parent = p.id;
  g.name = p.name; // the town names variants; the default is the parent's name
  const dh = r.range(-limits.hue, limits.hue);
  for (const k of Object.keys(g.palette)) if (g.palette[k] && k !== 'eye') g.palette[k] = shift(g.palette[k], dh * (k === 'glow' ? .4 : 1), r.range(-.06, .06), r.range(-.04, .04));
  g.size = p.size * (1 + r.range(-limits.size, limits.size));
  for (const k of Object.keys(g.morphs)) g.morphs[k] = p.morphs[k] + r.range(-limits.morph, limits.morph);
  g.pattern.scale = p.pattern.scale * (1 + r.range(-limits.patternScale, limits.patternScale));
  if (r.next() < .2) g.pattern.type = r.pick(['stripes', 'spots', 'rosettes', 'bands', 'freckles']);
  for (const part of g.parts) part.scale *= 1 + r.range(-.12, .12);
  return sanitizeGenome(g);
}

// What each body plan may wear when a brand-new species is made: [chance, [part types], socket,
// [min, max] scale, mirror]. One entry with several types picks one of them.
const CENTRE = false;
const RECIPES = {
  hexapod: [[.85, ['shell.dome_moss', 'shell.dome', 'shell.cap', 'burst.thistle'], 'back', [.6, 1], CENTRE], [.3, ['burst.thistle'], 'back_front', [1, 1.6], CENTRE],
    [1, ['eye.round', 'eye.glow'], 'eyeA', [.7, 1.3]], [.25, ['eye.stalk'], 'head_top', [.6, 1]], [.3, ['eye.glow'], 'eyeB', [.6, 1]],
    [.5, ['feeler.whip', 'feeler.feather'], 'head_top', [.6, 1.4]], [.5, ['claw.hook'], 'foot', [.7, 1.2]], [.25, ['claw.pincer'], 'shoulder', [.8, 1.3]],
    [.4, ['cap.glow'], 'tail_tip', [.7, 1.2], CENTRE], [.25, ['burst.thistle'], 'tail_tip', [.8, 1.4], CENTRE]],
  hopper: [[.8, ['frond.leaf', 'frond.short'], 'head_top', [.7, 1.2]], [.4, ['frond.short'], 'head_top', [.7, 1.1]], [.7, ['tail.puff'], 'tail_tip', [.6, 1.4], CENTRE],
    [.7, ['nose.button'], 'nose', [.8, 1.3], CENTRE], [1, ['eye.round', 'eye.glow'], 'eyeA', [.8, 1.3]], [.2, ['cap.glow'], 'back', [.8, 1.2], CENTRE],
    [.3, ['feeler.whip', 'feeler.feather'], 'head_top', [.5, 1]]],
  flutter: [[1, ['wings.luna', 'wings.round'], 'fore', [.8, 1.25]], [.9, ['feeler.feather', 'feeler.whip'], 'ant', [.6, 1.1]], [1, ['eye.round', 'eye.glow'], 'eyeA', [.3, .6]],
    [.8, ['legs.tucked'], 'under', [.9, 1.2], CENTRE], [.3, ['lure.lamp'], 'lure', [.9, 1.1], CENTRE]],
  bird: [[1, ['wings.folded'], 'wing', [.85, 1.2]], [.9, ['plume.fan'], 'tail_tip', [.7, 1.3], CENTRE], [.6, ['crest.plume'], 'head_top', [.6, 1.4], CENTRE],
    [1, ['beak.seed', 'beak.long'], 'nose', [.8, 1.2], CENTRE], [1, ['legs.bird'], 'foot', [.9, 1.15]], [1, ['eye.round', 'eye.glow'], 'eyeA', [.5, .9]]],
  swimmer: [[1, ['fin.tail', 'fin.fluke', 'filaments'], 'tail_tip', [.7, 1.3], CENTRE], [.8, ['fin.paddle'], 'fin', [.5, 1.2]], [.3, ['fin.paddle'], 'finB', [.5, 1]],
    [.5, ['fin.dorsal'], 'dorsal', [.6, 1.2], CENTRE], [.4, ['fin.anal'], 'anal', [.6, 1.1], CENTRE], [.2, ['veil.lobes'], 'fin', [.7, 1]],
    [.2, ['gills.crown'], 'head_top', [.6, 1], CENTRE], [.3, ['whiskers'], 'nose', [.7, 1.2], CENTRE], [.4, ['spots.glow'], 'flank', [.8, 1.2]],
    [1, ['eye.round', 'eye.glow'], 'eyeA', [.5, 1]]],
  slug: [[.9, ['eye.stalk'], 'stalk', [.7, 1.2]], [.6, ['beads.tallow'], 'back', [.8, 1.1], CENTRE], [.4, ['horns.soft'], 'horn', [.7, 1.3]],
    [.3, ['cap.glow'], 'back_rear', [.7, 1.2], CENTRE]],
};
const CLIP0 = { hexapod: ['idle', 'walk'], hopper: ['idle', 'hop'], flutter: ['rest', 'fly'], bird: ['idle', 'hop'], swimmer: ['swim', 'idle'], slug: ['crawl', 'idle'] };

/** A never-before-seen species (any body plan unless one is given): what a manifestation or
 *  a wild mutation spawns. Always valid and within budget. */
export function randomGenome(seed, plan) {
  const r0 = rngFrom(`plan:${seed}`);
  plan = PLANS[plan] ? plan : r0.pick(Object.keys(PLANS));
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
  for (const [chance, types, socket, [lo, hi], mirror] of RECIPES[plan]) {
    if (r.next() >= chance) continue;
    const type = r.pick(types);
    if (type === 'veil.lobes' && parts.some((p) => p.socket === 'fin')) continue;
    parts.push({ type, socket, scale: r.range(lo, hi), mirror: mirror !== false });
  }
  const coats = P.coats.length && r.next() < (plan === 'bird' ? 1 : plan === 'flutter' ? 1 : .45) ? [{ type: r.pick(P.coats), density: r.range(.5, 1), length: r.range(.7, 1.4) }] : [];
  const layers = []; if (P.layers.includes('spines') && r.next() < .4) layers.push({ type: 'spines', density: r.range(.3, 1), length: r.range(.6, 1.4) });
  if (P.layers.includes('teeth') && r.next() < .5) layers.push({ type: 'teeth', density: 1, length: r.range(.8, 1.3) });
  const size = { hexapod: [.8, 2], hopper: [.5, 1.1], flutter: [.35, .8], bird: [.5, 1], swimmer: [.4, 1.4], slug: [.5, 1.1] }[plan];
  return sanitizeGenome({
    id: `new-${plan}-${String(seed).replace(/[^a-z0-9]/gi, '').slice(0, 16)}`, name: 'Unnamed', plan,
    size: r.range(...size), morphs, palette, parts, coats, layers,
    pattern: { type: r.pick(['none', 'stripes', 'spots', 'rosettes', 'bands', 'freckles']), scale: r.range(2, 6), contrast: r.range(.2, .7) },
    glow: { strength: r.range(.2, 1) }, anim: { speed: r.range(.7, 1.3), default: r.pick(CLIP0[plan]) },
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

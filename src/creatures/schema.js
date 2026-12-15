// Creature genome: the data a species is made of (assets §18.3a, survival.md §16.4).
// sanitizeGenome() fills defaults and CLAMPS every value to a safe range, so any genome
// (a preset, an ecosystem variant, or one an awakened NPC manifests, living-npcs §14.13)
// renders, animates and stays in the performance budget. Plain JS for now; becomes a zod
// schema in shared/ at P2.

export const PLANS = {
  hexapod: {
    morphs: ['long', 'girth', 'legs', 'neck', 'head', 'snout', 'tail'],
    coats: ['fur', 'moss'],
    layers: ['spines', 'teeth'],
    parts: ['shell.dome_moss', 'shell.dome', 'shell.cap', 'burst.thistle', 'feeler.whip', 'feeler.feather', 'claw.hook', 'claw.pincer', 'eye.round', 'eye.glow', 'eye.stalk', 'cap.glow'],
    sockets: ['back', 'back_front', 'shoulder', 'head_top', 'eyeA', 'eyeB', 'foot', 'tail_tip', 'nose'],
    clips: ['idle', 'walk', 'stalk', 'lunge'],
  },
  hopper: {
    morphs: ['round', 'long', 'legs', 'head', 'snout', 'tail'],
    coats: ['fur', 'moss'],
    layers: [],
    parts: ['frond.leaf', 'frond.short', 'tail.puff', 'nose.button', 'eye.round', 'eye.glow', 'eye.stalk', 'cap.glow', 'claw.hook', 'feeler.whip', 'feeler.feather'],
    sockets: ['back', 'back_front', 'head_top', 'eyeA', 'eyeB', 'cheek', 'foot', 'tail_tip', 'nose'],
    clips: ['idle', 'hop', 'puff'],
  },
  flutter: {
    morphs: ['plump', 'long', 'head'],
    coats: ['fur'],
    layers: [],
    parts: ['wings.luna', 'wings.round', 'lure.lamp', 'legs.tucked', 'eye.round', 'eye.glow', 'eye.stalk', 'feeler.feather', 'feeler.whip', 'cap.glow'],
    sockets: ['fore', 'hind', 'ant', 'eyeA', 'under', 'lure', 'back', 'tail_tip', 'nose'],
    clips: ['rest', 'fly'],
  },
  bird: {
    morphs: ['plump', 'long', 'head', 'neck'],
    coats: ['feathers'],
    layers: [],
    parts: ['wings.folded', 'plume.fan', 'crest.plume', 'beak.seed', 'beak.long', 'legs.bird', 'eye.round', 'eye.glow', 'eye.stalk', 'cap.glow', 'feeler.feather', 'feeler.whip'],
    sockets: ['wing', 'foot', 'eyeA', 'tail_tip', 'head_top', 'nose', 'back'],
    clips: ['idle', 'hop', 'flap'],
  },
  swimmer: {
    morphs: ['long', 'flat', 'round', 'head', 'tail'],
    coats: [],
    layers: [],
    parts: ['fin.tail', 'fin.fluke', 'fin.dorsal', 'fin.anal', 'fin.paddle', 'veil.lobes', 'gills.crown', 'whiskers', 'spots.glow', 'filaments', 'eye.round', 'eye.glow', 'eye.stalk', 'cap.glow', 'feeler.whip'],
    sockets: ['fin', 'finB', 'eyeA', 'flank', 'tail_tip', 'dorsal', 'anal', 'head_top', 'nose', 'back'],
    clips: ['swim', 'idle'],
  },
  slug: {
    morphs: ['long', 'plump', 'flat', 'tail'],
    coats: [],
    layers: [],
    parts: ['eye.stalk', 'beads.tallow', 'horns.soft', 'eye.round', 'eye.glow', 'cap.glow', 'feeler.whip', 'feeler.feather'],
    sockets: ['stalk', 'horn', 'back', 'back_rear', 'tail_tip', 'nose'],
    clips: ['crawl', 'idle'],
  },
};

export const LIMITS = {
  size: [0.05, 5],          // body length, game units
  morph: [-1, 1.2],
  partScale: [0.3, 2.2],
  maxParts: 12,
  coatDensity: [0, 1],
  coatLength: [0.4, 2],
  patternScale: [0.5, 12],
  glowStrength: [0, 1.5],
  speed: [0.4, 2],
};

const clamp = (x, [a, b], d) => (Number.isFinite(+x) ? Math.min(b, Math.max(a, +x)) : d);
const HEX = /^#[0-9a-f]{6}$/i;
const col = (c, d) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : d);
const PATTERN_TYPES = ['none', 'stripes', 'spots', 'rosettes', 'bands', 'freckles', 'plates'];

/** Defaults + clamps. Unknown parts, coats, layers, sockets and morphs are dropped. */
export function sanitizeGenome(g = {}) {
  const plan = PLANS[g.plan] ? g.plan : 'hexapod';
  const P = PLANS[plan];
  const morphs = {};
  for (const m of P.morphs) morphs[m] = clamp(g.morphs?.[m], LIMITS.morph, 0);
  const pal = g.palette || {};
  const palette = {
    back: col(pal.back, '#4a4a78'), belly: col(pal.belly, '#e8d0c0'), pattern: col(pal.pattern, '#2a2048'),
    accent: col(pal.accent, '#8a6ac0'), coat: col(pal.coat, col(pal.back, '#4a4a78')), glow: col(pal.glow, '#ffc070'),
    eye: col(pal.eye, null), eyeGlow: col(pal.eyeGlow, null), glow2: col(pal.glow2, null),
  };
  const sockOk = (s) => P.sockets.some((x) => s === x || s.startsWith(x));
  const parts = (Array.isArray(g.parts) ? g.parts : [])
    .filter((p) => p && P.parts.includes(p.type) && typeof p.socket === 'string' && sockOk(p.socket))
    .slice(0, LIMITS.maxParts)
    .map((p) => ({ type: p.type, socket: p.socket, scale: clamp(p.scale, LIMITS.partScale, 1), mirror: p.mirror !== false,
      ...(col(p.colour, null) ? { colour: col(p.colour, null) } : {}) }));  // optional own colour for the part's main slot
  const coats = (Array.isArray(g.coats) ? g.coats : []).filter((c) => c && P.coats.includes(c.type)).slice(0, 2)
    .map((c) => ({ type: c.type, density: clamp(c.density, LIMITS.coatDensity, .7), length: clamp(c.length, LIMITS.coatLength, 1), regionMin: clamp(c.regionMin, [-1, 1], -1) }));
  const layers = (Array.isArray(g.layers) ? g.layers : []).filter((l) => l && P.layers.includes(l.type)).slice(0, 3)
    .map((l) => ({ type: l.type, density: clamp(l.density, LIMITS.coatDensity, 1), length: clamp(l.length, LIMITS.coatLength, 1), regionMin: clamp(l.regionMin, [-1, 1], -1) }));
  return {
    id: String(g.id || 'unnamed').slice(0, 64), name: String(g.name || g.id || 'Unnamed').slice(0, 64), plan,
    size: clamp(g.size, LIMITS.size, 1),
    morphs, palette, parts, coats, layers,
    pattern: { type: PATTERN_TYPES.includes(g.pattern?.type) ? g.pattern.type : 'none', scale: clamp(g.pattern?.scale, LIMITS.patternScale, 3), contrast: clamp(g.pattern?.contrast, [0, 1], .5) },
    glow: { strength: clamp(g.glow?.strength, LIMITS.glowStrength, .6) },
    anim: { speed: clamp(g.anim?.speed, LIMITS.speed, 1), default: P.clips.includes(g.anim?.default) ? g.anim.default : P.clips[0] },
    ecology: g.ecology || {}, population: g.population || {}, parent: g.parent || null,
  };
}

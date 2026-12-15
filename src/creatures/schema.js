// Creature genome: the data a species is made of (assets §18.3a, survival.md §16.4).
// sanitizeGenome() fills defaults and CLAMPS every value to a safe range, so any genome
// (a preset, an ecosystem variant, or one an awakened NPC manifests, living-npcs §14.13)
// renders, animates and stays in the performance budget. Plain JS for now; becomes a zod
// schema in shared/ at P2.

// What each body plan offers (morphs, parts, sockets, coats, layers, clips) is read from the
// built kits, never typed by hand: see tools/assets/kits.mjs and content/plans/.
import { PLANS } from './plans.gen.js';
export { PLANS };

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

// People (plans whose kit offers clothes: the biped). Cloth colours are slots a garment names.
export const CLOTH_SLOTS = ['outer', 'mid', 'lower', 'feet', 'neck', 'lining'];
export const KEEPSAKE_SOCKETS = ['lapel', 'belt', 'neck_pin', 'keepsake_wrist'];
const CLOTH_DEFAULTS = { outer: '#6a5a8a', mid: '#c8a878', lower: '#4a4060', feet: '#3a2a28', neck: '#e8d8c0', lining: '#8a6a4a' };

/** Clothes, hair, keepsakes and expression for a person genome (empty for creatures). */
function dressed(g, P) {
  const c = g.cloth || {}, cloth = {};
  for (const k of CLOTH_SLOTS) cloth[k] = col(c[k], CLOTH_DEFAULTS[k]);
  const colourOf = (x, d) => (CLOTH_SLOTS.includes(x) ? x : col(x, d));
  const clothes = (Array.isArray(g.clothes) ? g.clothes : []).filter((x) => x && P.clothes.includes(x.type)).slice(0, 6)
    .map((x) => ({ type: x.type, colour: colourOf(x.colour, 'outer') }));
  const hair = g.hair && P.hair.includes(g.hair.type) ? { type: g.hair.type, colour: col(g.hair.colour, '#3a2a2a') } : null;
  const keepsakes = (Array.isArray(g.keepsakes) ? g.keepsakes : [])
    .filter((k) => k && typeof k.type === 'string' && k.type.startsWith('keepsake.') && P.parts.includes(k.type) && KEEPSAKE_SOCKETS.some((s) => k.socket === s || k.socket === s + 'L' || k.socket === s + 'R'))
    .slice(0, 3).map((k) => ({ type: k.type, socket: k.socket, scale: clamp(k.scale, LIMITS.partScale, 1), mirror: false, ...(col(k.colour, null) ? { colour: col(k.colour, null) } : {}) }));
  const faces = P.clips.filter((x) => x.startsWith('expr_')).map((x) => x.slice(5));
  return { cloth, clothes, hair, keepsakes, expression: faces.includes(g.expression) ? g.expression : 'neutral' };
}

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
    ...(P.clothes?.length ? { metal: col(pal.metal, '#b8945a'), wing: col(pal.wing, '#e8f0f8'), wingEdge: col(pal.wingEdge, '#b8d8f0') } : {}),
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
    tier: clamp(g.tier, [0, 9], 0) | 0,  // the variant tier it was made at (§16.4), for the admin view
    ...(typeof g.mate === 'string' ? { mate: g.mate.slice(0, 64) } : {}),
    ...(P.clothes?.length ? dressed(g, P) : {}),
  };
}

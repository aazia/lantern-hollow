// Creature genome: the data a species is made of (assets §18.3a, survival.md §16.4).
// sanitizeGenome() fills defaults and CLAMPS every value to a safe range, so any genome
// (a preset, an ecosystem variant, or one an awakened NPC manifests, living-npcs §14.13)
// renders, animates and stays in the performance budget. Plain JS for now; becomes a zod
// schema in shared/ at P2.

// What each body plan offers (morphs, parts, sockets, coats, layers, clips) is read from the
// built kits, never typed by hand: see tools/assets/kits.mjs and content/plans/.
import { PLANS } from './plans.gen.js';
export { PLANS };
import GENES from '../../content/rules/genes.json' with { type: 'json' };
export { GENES };

export const LIMITS = {
  size: [0.05, 5],          // body length, game units
  morph: [-1, 1.2],
  partScale: [0.3, 2.2],
  maxParts: 16,             // NPCs carry hidden clip props (Hank: knife, whittle, bow, banjo); hidden ones cost nothing until shown
  coatDensity: [0, 1],
  coatLength: [0.4, 2],
  patternScale: [0.5, 12],
  glowStrength: [0, 1.5],
  speed: [0.4, 2],
};

const clamp = (x, [a, b], d) => (Number.isFinite(+x) ? Math.min(b, Math.max(a, +x)) : d);
const HEX = /^#[0-9a-f]{6}$/i;
const col = (c, d) => (typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : d);
const PATTERN_TYPES = ['none', 'stripes', 'spots', 'rosettes', 'bands', 'freckles', 'plates', 'marble', 'patches'];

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

// ---------- colour forms (docs/design/specs/creature-colour-forms.md) ----------
// A form's look: palette overrides, a pattern change, eyes ('pink', 'dark' or a hex), a glow colour, a halved animal's
// other side, belly marks. Numbering is 1-based over the preset's forms list, append-only (src/sim/dnaForms.ts).
const FORM_INHERIT = ['recessive', 'dominant', 'age', 'season', 'unique'];
const FORM_RARITY = ['common', 'uncommon', 'rare', 'veryRare'];
const PALETTE_SLOTS = ['back', 'belly', 'pattern', 'accent', 'coat', 'glow', 'glow2', 'eyeGlow'];
export const PINK_EYE = '#e05a74';
function sanitizeLook(l = {}) {
  const palette = {};
  for (const k of PALETTE_SLOTS) if (col(l.palette?.[k], null)) palette[k] = col(l.palette[k], null);
  const p = l.pattern || {}, pattern = {};
  if (PATTERN_TYPES.includes(p.type)) pattern.type = p.type;
  if (Number.isFinite(+p.scale) && p.scale !== undefined) pattern.scale = clamp(p.scale, LIMITS.patternScale, 3);
  if (Number.isFinite(+p.contrast) && p.contrast !== undefined) pattern.contrast = clamp(p.contrast, [0, 1], .5);
  const eyes = l.eyes === 'pink' || l.eyes === 'dark' ? l.eyes : col(l.eyes, null);
  return {
    ...(Object.keys(palette).length ? { palette } : {}), ...(Object.keys(pattern).length ? { pattern } : {}),
    ...(eyes ? { eyes } : {}), ...(col(l.glow, null) ? { glow: col(l.glow, null) } : {}),
    ...(col(l.split?.back, null) ? { split: { back: col(l.split.back, null) } } : {}), ...(l.bellyMarks === true ? { bellyMarks: true } : {}),
  };
}
function sanitizeForm(f = {}) {
  return {
    id: String(f.id ?? '').slice(0, 32), inheritance: FORM_INHERIT.includes(f.inheritance) ? f.inheritance : 'recessive',
    ...(FORM_RARITY.includes(f.rarity) ? { rarity: f.rarity } : {}),
    ...(f.sex === 0 || f.sex === 1 ? { sex: f.sex } : {}), ...(Number.isFinite(+f.days) && f.days !== undefined ? { days: clamp(f.days, [1, 3650], 365) } : {}),
    look: sanitizeLook(f.look),
  };
}
function sanitizeChange(c = {}) {
  if (c.kind === 'season' && Array.isArray(c.months)) return { kind: 'season', months: c.months.filter((m) => Number.isInteger(m) && m >= 1 && m <= 12), look: sanitizeLook(c.look) };
  if (c.kind === 'age') return { kind: 'age', days: clamp(c.days, [1, 3650], 365), ...(c.sex === 0 || c.sex === 1 ? { sex: c.sex } : {}), look: sanitizeLook(c.look) };
  return null;
}
/** JS twin of src/sim/dnaForms.ts visibleForm (tests/unit/creatures-forms.test.ts keeps them equal). */
export function visibleFormJs(ind, forms) {
  const [a = 0, b = 0] = ind.fm ?? [];
  const dom = [a, b].filter((k) => forms[k - 1]?.inheritance === 'dominant').sort((x, y) => x - y)[0];
  if (dom) return dom;
  return a === b && forms[a - 1]?.inheritance === 'recessive' ? a : 0;
}
const DAY_MS = 86400000;
const nyMonth = (now) => +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' }).format(new Date(now));
function mixHex(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  return '#' + [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t).toString(16).padStart(2, '0')).join('');
}
/** Apply a look to a palette and pattern, blended by t (0 none, 1 whole). */
function applyLook(g, look, t = 1) {
  const palette = { ...g.palette };
  for (const [k, c] of Object.entries(look.palette || {})) palette[k] = mixHex(palette[k] || palette.back, c, t);
  if (look.glow) { palette.glow = mixHex(palette.glow, look.glow, t); if (palette.glow2) palette.glow2 = mixHex(palette.glow2, look.glow, t); }
  const lp = look.pattern || {}, pattern = { ...g.pattern };
  if (lp.type && t >= .5) pattern.type = lp.type;
  if (lp.scale !== undefined) pattern.scale = pattern.scale + (lp.scale - pattern.scale) * t;
  if (lp.contrast !== undefined) pattern.contrast = pattern.contrast + (lp.contrast - pattern.contrast) * t;
  return { ...g, palette, pattern };
}

/**
 * The colour form an individual shows, with its season and age changes: { genome, form, eyes, split, bellyMarks }.
 * Order (plan): species → form → age and season changes; the DNA hue and light shift goes on top in expressGenes.
 */
export function applyForms(g, dna = {}, now = Date.now()) {
  const forms = g.forms || [], forbid = g.dna?.forbidForms || [];
  let k = Number.isInteger(dna.u) && forms[dna.u - 1]?.inheritance === 'unique' ? dna.u : visibleFormJs(dna, forms);
  if (forbid.includes(forms[k - 1]?.id)) k = 0;
  const ageDays = Number.isFinite(+dna.born) && dna.born !== undefined ? Math.max(0, Math.floor(now / DAY_MS) - dna.born) : 0;
  const sexOk = (x) => x.sex === undefined || x.sex === dna.sx;
  let out = g, form = forms[k - 1] ?? null, look = form?.look ?? {};
  if (form) out = applyLook(out, look);
  // age forms (not inherited): blend in over their days for the sex they affect (mossback: old males darken)
  forms.forEach((f) => { if (f.inheritance === 'age' && !forbid.includes(f.id) && sexOk(f) && ageDays > 0) {
    const t = Math.min(1, ageDays / (f.days ?? 1095)); out = applyLook(out, f.look, t); if (t >= .5) form = f; } });
  // changes every animal goes through: seasons (New York month), age
  const month = nyMonth(now);
  for (const c of g.changes || []) {
    if (c.kind === 'season' && c.months.includes(month)) out = applyLook(out, c.look);
    if (c.kind === 'age' && sexOk(c)) out = applyLook(out, c.look, Math.min(1, ageDays / c.days));
  }
  const eyes = look.eyes === 'pink' ? PINK_EYE : look.eyes && look.eyes !== 'dark' ? look.eyes : null;
  if (eyes && out.palette.eyeGlow) out = { ...out, palette: { ...out.palette, eyeGlow: eyes } };
  return { genome: out, form: form?.id ?? null, eyes: eyes && !out.palette.eyeGlow ? eyes : null, split: look.split ?? null, bellyMarks: !!look.bellyMarks };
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
  // a wing part's own look (people: Lune's dusky moth wings, Augie's smoked glass): its colour is the root, and edge,
  // ring (eyespots) and lead (leading edge) win over the palette's; opacity < 1 is glassy; fold 0..1 lays it down the
  // back; spots: false drops its glowing eyespots
  const wingLook = (p) => !/^wings\./.test(p.type) ? {} : {
    ...Object.fromEntries(['edge', 'ring', 'lead'].flatMap((k) => (col(p[k], null) ? [[k, col(p[k], null)]] : []))),
    ...(typeof p.opacity === 'number' ? { opacity: clamp(p.opacity, [0.2, 1], 1) } : {}),
    ...(typeof p.fold === 'number' ? { fold: clamp(p.fold, [0, 1], 0) } : {}),
    ...(p.spots === false ? { spots: false } : {}),
  };
  const parts = (Array.isArray(g.parts) ? g.parts : [])
    .filter((p) => p && P.parts.includes(p.type) && typeof p.socket === 'string' && sockOk(p.socket))
    .slice(0, LIMITS.maxParts)
    .map((p) => ({ type: p.type, socket: p.socket, scale: clamp(p.scale, LIMITS.partScale, 1), mirror: p.mirror !== false, ...(p.hidden === true ? { hidden: true } : {}),
      ...(col(p.colour, null) ? { colour: col(p.colour, null) } : {}),  // optional own colour for the part's main slot
      ...wingLook(p) }));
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
    ...(Array.isArray(g.dna?.forbid) || Array.isArray(g.dna?.forbidForms) ? { dna: {
      ...(Array.isArray(g.dna?.forbid) ? { forbid: g.dna.forbid.filter((q) => QUIRKS.includes(q)) } : {}),
      ...(Array.isArray(g.dna?.forbidForms) ? { forbidForms: g.dna.forbidForms.filter((x) => typeof x === 'string').slice(0, 12) } : {}) } } : {}),
    ...(Array.isArray(g.forms) ? { forms: g.forms.slice(0, 12).map(sanitizeForm) } : {}),
    ...(Array.isArray(g.changes) ? { changes: g.changes.slice(0, 4).map(sanitizeChange).filter(Boolean) } : {}),
  };
}

// ---------- creature DNA (survival.md §16.4): one individual on top of its species genome ----------
// Genes and quirks are data in content/rules/genes.json, shared with the sim (src/sim/dna.ts).

/** Quirk kinds an individual can carry; a species may forbid some (genome.dna.forbid). */
export const QUIRKS = ['missing', 'damaged', 'oddEye'];
const GENE_MAX = 100;
const NO_SHIFT = ['eye', 'eyeGlow'];
const ODD_EYES = ['#7fd0ff', '#ffa424', '#8fe05a'];  // ice blue, amber, leaf green  // eyes keep the species colour (oddEye is a quirk of its own)

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, '0')).join('');
}
/** A colour turned by dh degrees and lightened by dl (0..1 lightness). */
export function shiftColour(hex, dh = 0, dl = 0) {
  if (!dh && !dl) return hex;  // no round trip through HSL: the species colour exactly
  const [h, s, l] = hexToHsl(hex);
  return hslToHex((h + dh + 360) % 360, s, Math.min(0.95, Math.max(0.03, l + dl)));
}

/** Gene values as −1…1 per gene id: an individual's genes (dna.g, in genes.json order) plus a
 *  variety's drift means (dna.drift, by id). Missing genes are 0 (the species exactly). */
export function geneValues(dna = {}) {
  const v = {};
  GENES.genes.forEach((gene, i) => {
    const own = Number.isFinite(+dna.g?.[i]) ? +dna.g[i] : 0, drift = Number.isFinite(+dna.drift?.[gene.id]) ? +dna.drift[gene.id] : 0;
    v[gene.id] = Math.min(2, Math.max(-2, (own + drift) / GENE_MAX));
  });
  return v;
}

/**
 * How one individual looks: applies its genes (and a variety's drift) to a species genome and
 * re-clamps to LIMITS. Deterministic: the same genome and dna always give the same result.
 *   dna: { seed?, g?: int[−100…100] in genes.json order, q?: { missing?, damaged?, oddEye? }, drift?: { geneId: mean } }
 * Returns { genome, instance }. instance is what the renderer needs per individual without new
 * draw calls: tint (hue and lightness shift), scale, the hidden and damaged part (index into
 * genome.parts, and which side of a mirrored pair), and an odd eye colour.
 */
export function expressGenes(genome, dna = {}, { now = Date.now() } = {}) {
  const fx = applyForms(sanitizeGenome(genome), dna, now), g = fx.genome;
  const v = geneValues(dna), R = Object.fromEntries(GENES.genes.map((x) => [x.id, x.range]));
  const at = (id) => (v[id] ?? 0) * (R[id] ?? 0);
  const dh = at('hue'), dl = at('light');
  const palette = Object.fromEntries(Object.entries(g.palette).map(([k, c]) => [k, c && !NO_SHIFT.includes(k) ? shiftColour(c, dh, dl) : c]));
  const bm = PLANS[g.plan].buildMorph ?? PLANS[g.plan].morphs[0];
  const morphs = { ...g.morphs, ...(bm !== undefined ? { [bm]: g.morphs[bm] + at('build') } : {}) };
  const out = sanitizeGenome({
    ...g, palette, morphs,
    size: g.size * (1 + at('size')),
    pattern: { ...g.pattern, scale: g.pattern.scale * (1 + at('patternScale')), contrast: g.pattern.contrast + at('contrast') },
    parts: g.parts.map((p) => ({ ...p, scale: p.scale * (1 + at('partScale')) })),
  });

  // quirks: only on non-eye parts, only if genes.json and the species allow them
  const allowed = (k) => GENES.defaultAllowedQuirks.includes(k) && !(g.dna?.forbid ?? []).includes(k);
  const body = (n) => (Number.isInteger(n) && n >= 1 && n <= out.parts.length && !out.parts[n - 1].type.startsWith('eye.') ? n - 1 : -1);
  const seed = Number.isFinite(+dna.seed) ? Math.abs(Math.trunc(+dna.seed)) : 0;
  const side = (k, bit) => (out.parts[k]?.mirror ? ((seed >> bit) & 1 ? 'R' : 'L') : null);  // which of a pair (seeded)
  const q = dna.q || {};
  const missing = allowed('missing') ? body(q.missing) : -1;
  const damaged = allowed('damaged') ? body(q.damaged) : -1;
  const odd = allowed('oddEye') && Number.isFinite(+q.oddEye) && +q.oddEye ? Math.max(-1, Math.min(1, +q.oddEye / GENE_MAX)) : 0;
  // the odd eye must be obvious at a glance (Azia: "pale blue against amber"): a big, clear iris in
  // whichever of ice blue, amber or leaf green sits furthest in hue from the body, nudged by the quirk
  const oddColour = (turn) => {
    const [bh] = hexToHsl(out.palette.back || '#808080');
    const far = (h) => Math.min(Math.abs(h - bh), 360 - Math.abs(h - bh));
    const pick = ODD_EYES.reduce((a, c) => (far(hexToHsl(c)[0]) > far(hexToHsl(a)[0]) ? c : a));
    return shiftColour(pick, turn);
  };
  const instance = {
    seed,
    hue: dh, light: dl, scale: out.size / Math.max(1e-6, g.size),
    missing: missing >= 0 ? { part: missing, side: side(missing, 0) } : null,
    damaged: damaged >= 0 && damaged !== missing ? { part: damaged, side: side(damaged, 1), nick: (seed % 997) / 997 } : null,
    oddEye: odd ? { colour: oddColour(odd * (GENES.quirks.oddEye.hue ?? 60)), side: (seed >> 2) & 1 ? 'R' : 'L' } : null,
    form: fx.form, eyes: fx.eyes, split: fx.split ? { back: shiftColour(fx.split.back, dh, dl) } : null, bellyMarks: fx.bellyMarks,
  };
  return { genome: out, instance };
}

// Settler-creation helpers (settler-creation.md): pure, no DOM. The rules are shared/settler.ts (backend's, also the
// server's check); this file only builds on them: "Surprise me", skin shades, the one build slider, and the biped
// genome the preview draws.
import {
  ACCESSORIES,
  EXPRESSIONS,
  GARMENT_SLOTS,
  HAIR_TYPES,
  KIN,
  KIN_IDS,
  LIDS,
  PATTERN_CONTRAST,
  PATTERNS,
  SIZE,
  TENT_CANVAS,
  TENT_SHAPES,
  clampColour,
  clampSettler,
  defaultLook,
  morphRange,
  type GarmentSlot,
  type KinId,
  type Morph,
  type SettlerLook,
} from '../../../shared/settler.ts';
import { SWATCHES } from './swatches.ts';

export type Look = SettlerLook;
type Rnd = () => number;

const pickOf = <T>(r: Rnd, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length] as T;
const between = (r: Rnd, a: number, b: number) => a + (b - a) * r();
type Option = { readonly type: string; readonly new?: true };
/** Options that exist (not "coming soon", §15). */
export const ready = (xs: readonly Option[]): Option[] => xs.filter((x) => !x.new);

/** Mix a colour toward white (k > 0) or black (k < 0), then keep it in the hollow's range. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)),
  );
  return clampColour('#' + ch.map((c) => c.toString(16).padStart(2, '0')).join(''));
}

/** Skin sets the belly (lighter) and the freckles/spots (darker) too (§6). */
export function withSkin(look: Look, hex: string): Look {
  const back = clampColour(hex);
  return clampSettler({ ...look, palette: { ...look.palette, back, belly: shade(back, 0.3), pattern: shade(back, -0.35) } });
}

/** The one build slider (§4): below 0 is slender, above 0 sturdy (girth). Its ends for a kin. */
export function buildRange(kin: KinId): { min: number; max: number } {
  return { min: -morphRange(kin, 'slender').max, max: morphRange(kin, 'girth').max };
}
export function buildOf(look: Look): number {
  return (look.morphs.girth ?? 0) - (look.morphs.slender ?? 0);
}
export function withBuild(look: Look, b: number): Look {
  const morphs = { ...look.morphs };
  delete morphs.slender;
  delete morphs.girth;
  if (b < 0) morphs.slender = -b;
  if (b > 0) morphs.girth = b;
  return clampSettler({ ...look, morphs });
}

/** Change kin: the other kin's parts go, the new kin's required ones come, every range is re-clamped. */
export function withKin(look: Look, kin: KinId): Look {
  return clampSettler({ ...look, kin });
}

/** A good random settler (§1 "Surprise me"): only options that exist (never "coming soon"), always valid. */
export function surprise(r: Rnd): Look {
  const kin = pickOf(r, KIN_IDS);
  const base = defaultLook(kin);
  const morphs: Partial<Record<Morph, number>> = {};
  const mild = (m: Morph) => {
    const g = morphRange(kin, m);
    // mostly near the middle of the range: a surprise should look like someone, not a caricature
    morphs[m] = Math.round(between(r, g.min, g.max) * 0.7 * 100) / 100;
  };
  (['belly', 'shoulders', 'leg_length', 'arm_length', 'hand_size', 'brow', 'nose_length', 'forehead', 'jowls'] as Morph[]).forEach(mild);
  if (r() < 0.3) morphs.stoop = Math.round(between(r, 0, morphRange(kin, 'stoop').max) * 50) / 100;
  const parts = [
    ...base.parts,
    ...KIN[kin].parts.filter((p) => !p.required && !p.new && r() < 0.5).map((p) => ({ type: p.type, socket: p.socket, scale: between(r, p.scale.min, p.scale.max) })),
  ].map((p) => (p.type === 'eye.almond' ? { ...p, scale: between(r, 0.95, 1.2) } : p));
  const clothes: { type: string; colour: string }[] = [];
  for (const slot of Object.keys(GARMENT_SLOTS) as GarmentSlot[]) {
    const s = GARMENT_SLOTS[slot];
    if (s.optional && r() < 0.4) continue;
    clothes.push({ type: pickOf(r, ready(s.options)).type, colour: slot === 'head' ? 'outer' : slot });
  }
  const skin = pickOf(r, SWATCHES.skin).hex;
  const cloth = Object.fromEntries(
    (['outer', 'mid', 'lower', 'feet', 'neck', 'lining'] as const).map((k) => [k, pickOf(r, SWATCHES.cloth).hex]),
  );
  const accessory = r() < 0.8 ? [{ type: pickOf(r, ready(ACCESSORIES)).type, socket: 'lapel' as const }] : [];
  const look = clampSettler({
    kin,
    size: Math.round(between(r, SIZE.min, SIZE.max) * 100) / 100,
    morphs,
    lid: pickOf(r, LIDS),
    palette: {
      back: skin,
      belly: shade(skin, 0.3),
      pattern: shade(skin, -0.35),
      accent: pickOf(r, SWATCHES.flush).hex,
      glow: pickOf(r, SWATCHES.glow).hex,
      eye: pickOf(r, SWATCHES.eye).hex,
    },
    cloth,
    clothes,
    hair: { type: pickOf(r, ready(HAIR_TYPES)).type, colour: pickOf(r, SWATCHES.hair).hex },
    parts,
    keepsakes: accessory,
    pattern: {
      type: pickOf(r, PATTERNS),
      scale: 6,
      contrast: Math.round(between(r, PATTERN_CONTRAST.min, PATTERN_CONTRAST.max) * 100) / 100,
    },
    expression: pickOf(r, EXPRESSIONS),
    tent: { shape: pickOf(r, TENT_SHAPES), canvas: pickOf(r, TENT_CANVAS).hex },
  } as Parameters<typeof clampSettler>[0]);
  return withBuild(look, Math.round(between(r, buildRange(kin).min, buildRange(kin).max) * 70) / 100);
}

/** A small seeded generator for Surprise me (mulberry32), so tests can repeat a surprise. */
export function rng(seed: number): Rnd {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The biped genome the preview builds (visuals' buildCreature fills the rest from the settler preset). Parts the
 *  kit doesn't have yet ("new" in §15) are simply not drawn: sanitizeGenome drops unknown parts. */
export function toGenome(look: Look, presetParts: readonly { type: string }[] = []): Record<string, unknown> {
  const ours = new Set(look.parts.map((p) => p.type));
  const kinTypes = new Set(KIN_IDS.flatMap((k) => KIN[k].parts.map((p) => p.type)));
  // keep the preset's other parts (brows and the like), drop its ears and eyes: the look decides those
  const keep = presetParts.filter((p) => !ours.has(p.type) && !kinTypes.has(p.type) && !p.type.startsWith('ear.') && p.type !== 'eye.almond');
  return {
    size: look.size,
    morphs: look.morphs,
    palette: look.palette,
    cloth: look.cloth,
    clothes: look.clothes.map((g) => ({ type: g.type, colour: g.colour })),
    hair: look.hair.type === 'none' ? null : look.hair,
    parts: [...keep, ...look.parts],
    keepsakes: look.keepsakes,
    pattern: look.pattern,
    expression: look.expression,
    anim: { speed: 1 }, // cosmetic only: players always move at 1.0 (§12)
  };
}

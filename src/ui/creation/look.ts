// Settler-creation helpers (settler-creation.md): pure, no DOM. The rules are shared/settler.ts (backend's, also the
// server's check); this file only builds on them: what is fixed for everyone, "Surprise me", skin shades, and the
// biped genome the preview draws.
import {
  GARMENT_SLOTS,
  HAIR_TYPES,
  KIN,
  KIN_IDS,
  MORPHS,
  TENT_CANVAS,
  TENT_SHAPES,
  clampColour,
  clampSettler,
  defaultLook,
  type GarmentSlot,
  type SettlerLook,
} from '../../../shared/settler.ts';
import { SWATCHES } from './swatches.ts';

export type Look = SettlerLook;
type Rnd = () => number;

const pickOf = <T>(r: Rnd, xs: readonly T[]): T => xs[Math.floor(r() * xs.length) % xs.length] as T;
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

/** Every new arrival glows the same (first-session brief; the server's NEW_GLOW). */
export const NEW_GLOW = '#ffc070';
/** The one body everyone has (Azia): the longest legs and arms, slender, the smallest shoulders, size 1. */
export const BODY = {
  slender: MORPHS.slender.max,
  shoulders: MORPHS.shoulders.min,
  leg_length: MORPHS.leg_length.max,
  arm_length: MORPHS.arm_length.max,
} as const;

/**
 * A look with everything that isn't the player's to choose put back: kin, body, face, glow, no freckles, no keepsake.
 * The player's are hair style and colour, eye colour, skin colour, clothes and the tent. Skin sets the belly (lighter)
 * and the flush.
 */
export function fixedLook(look: Look): Look {
  const base = defaultLook('drifter');
  const back = clampColour(look.palette.back);
  return clampSettler({
    ...base,
    morphs: { ...BODY },
    palette: {
      back,
      belly: shade(back, 0.3),
      pattern: shade(back, -0.35),
      accent: flush(back),
      glow: NEW_GLOW,
      eye: look.palette.eye,
    },
    cloth: look.cloth,
    clothes: look.clothes,
    hair: look.hair,
    tent: look.tent,
  });
}

/** Cheeks: the skin, warmed toward rose. */
function flush(skin: string): string {
  const mix = (at: number, rose: number) => Math.round(parseInt(skin.slice(at, at + 2), 16) * 0.65 + rose * 0.35);
  return clampColour('#' + [mix(1, 0xc0), mix(3, 0x50), mix(5, 0x48)].map((c) => c.toString(16).padStart(2, '0')).join(''));
}

export function withSkin(look: Look, hex: string): Look {
  return fixedLook({ ...look, palette: { ...look.palette, back: hex } });
}

/** A good random settler ("Surprise me"): only what a player may choose, and only options that exist. */
export function surprise(r: Rnd): Look {
  const base = defaultLook('drifter');
  const clothes: Look['clothes'] = [];
  for (const slot of Object.keys(GARMENT_SLOTS) as GarmentSlot[]) {
    const s = GARMENT_SLOTS[slot];
    if (s.optional && r() < 0.4) continue;
    clothes.push({ type: pickOf(r, ready(s.options)).type, colour: slot === 'head' ? 'outer' : slot });
  }
  const skin = pickOf(r, SWATCHES.skin).hex;
  const cloth = Object.fromEntries(
    (['outer', 'mid', 'lower', 'feet', 'neck', 'lining'] as const).map((k) => [k, pickOf(r, SWATCHES.cloth).hex]),
  ) as Look['cloth'];
  return fixedLook({
    ...base,
    palette: { ...base.palette, back: skin, eye: pickOf(r, SWATCHES.eye).hex },
    cloth,
    clothes,
    hair: { type: pickOf(r, ready(HAIR_TYPES)).type, colour: pickOf(r, SWATCHES.hair).hex },
    tent: { shape: pickOf(r, TENT_SHAPES), canvas: pickOf(r, TENT_CANVAS).hex },
  });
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

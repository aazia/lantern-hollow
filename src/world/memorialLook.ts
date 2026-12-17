// What a memorial tree shows of the person who died (Astra's Batch 6, made by Azia with Astra), read from the server's
// memorial: their kin always (drifter if unknown), and, once the server sends it, their death-time shape: size,
// morphs (her rig's ranges), hair as one of her five crowns, hair and glow colours. Without a shape, the plain tree
// of that kin: size 1, neutral, no crown (Azia, 2026-12-16). Pure (no renderer), for src/world/memorials.ts and tests.
import * as THREE from 'three';
import { z } from 'zod';
import type { Memorial } from '../player/memorials.ts';
import { KIN_IDS, type KinId } from '../../shared/settler.ts';
import RIG_JSON from '../../assets/src/astra/batch-6-memorials/memorial-tree-rig.json' with { type: 'json' };

export const clamp = (n: number, a = 0, b = 1): number =>
  Math.min(b, Math.max(a, Number.isFinite(n) ? n : a));

const V3 = z.tuple([z.number(), z.number(), z.number()]);
export const RIG = z
  .object({
    bones: z.array(z.object({ name: z.string(), parent: z.string().nullable(), head: V3, tail: V3 })),
    morphs: z.array(z.object({ name: z.string(), range: z.tuple([z.number(), z.number()]) })),
    sockets: z.array(z.object({ name: z.string() })),
  })
  .parse(RIG_JSON);

/** Her five crowns; the settler's newer hair types take the nearest. */
export type Crown = 'none' | 'short' | 'long' | 'bun' | 'combed_forward';
const CROWN: Record<string, Crown> = {
  none: 'none',
  short: 'short',
  long: 'long',
  bun: 'bun',
  braids: 'long',
  ponytail: 'long',
  curls: 'short',
  cropped: 'short',
  tuft: 'combed_forward',
};

/** What a tree needs of the person: kin always; the rest once the server sends the death-time shape. */
export interface TreeLook {
  kin: KinId;
  size: number;
  morphs: Partial<Record<string, number>>;
  crown: Crown;
  hairColour?: string;
  glow?: string;
}

/** The look of a memorial from the message (kin and shape are read if present; otherwise the plain tree). */
export function treeLook(m: Memorial): TreeLook {
  const x = m as Memorial & {
    kin?: unknown;
    shape?: {
      kin?: unknown;
      size?: unknown;
      morphs?: unknown;
      hair?: { type?: unknown; colour?: unknown };
      glow?: unknown;
    };
  };
  const k = x.kin ?? x.shape?.kin;
  const kin: KinId = (KIN_IDS as readonly unknown[]).includes(k) ? (k as KinId) : 'drifter';
  const s = x.shape;
  if (!s) return { kin, size: 1, morphs: {}, crown: 'none' };
  const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
  const morphs: Record<string, number> = {};
  if (s.morphs && typeof s.morphs === 'object')
    for (const [name, v] of Object.entries(s.morphs as Record<string, unknown>))
      if (typeof v === 'number' && RIG.morphs.some((r) => r.name === name)) morphs[name] = v;
  return {
    kin,
    size: typeof s.size === 'number' ? clamp(s.size, 0.92, 1.08) : 1,
    morphs,
    crown: CROWN[typeof s.hair?.type === 'string' ? s.hair.type : 'none'] ?? 'none',
    hairColour: hex(s.hair?.colour),
    glow: hex(s.glow),
  };
}

/** Her tint: the painted colour moved toward the person's, keeping its light (white when there's no colour). */
export function tint(source: string | undefined, role: 'bark' | 'leaf' | 'blossom'): THREE.Color {
  const c = new THREE.Color(1, 1, 1);
  if (!source) return c;
  const paint = new THREE.Color(source);
  if (role === 'bark') paint.multiplyScalar(0.6).lerp(new THREE.Color('#2d2b3c'), 0.42);
  if (role === 'blossom' && (paint.r < paint.g || paint.g < paint.b)) return c;
  const lum = Math.max(0.025, 0.299 * paint.r + 0.587 * paint.g + 0.114 * paint.b);
  paint.r = clamp(paint.r / lum, 0.18, 1.87);
  paint.g = clamp(paint.g / lum, 0.18, 1.87);
  paint.b = clamp(paint.b / lum, 0.18, 1.87);
  return c.lerp(paint, role === 'leaf' ? 0.54 : 0.37);
}

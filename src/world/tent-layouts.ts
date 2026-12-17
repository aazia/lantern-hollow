// Where things stand in and around each tent (content/rules/tent-layouts.json: Astra's layouts, made by Azia with
// Astra), in tent-local metres (door +Z, origin at the ground centre), and the one helper that turns a spot into the
// world: used by the furniture (src/world/tentInsides.ts), the claim stake and the tent frog (src/world/tents.ts),
// and client's frog card (src/npc/frog.ts). No three.js here, so tests and tools can use it.
import { z } from 'zod';
import { TENT_SHAPES } from '../../shared/settler.ts';
import LAYOUTS_JSON from '../../content/rules/tent-layouts.json' with { type: 'json' };

const V3 = z.tuple([z.number(), z.number(), z.number()]);
const Spot = z.object({ id: z.string(), position: V3, yaw: z.number(), scale: V3 });
export const TENT_LAYOUTS = z
  .object({
    about: z.string(),
    insideLod: z.tuple([z.number().positive(), z.number().positive()]),
    layouts: z.object(
      Object.fromEntries(TENT_SHAPES.map((s) => [s, z.array(Spot)])) as Record<
        (typeof TENT_SHAPES)[number],
        z.ZodArray<typeof Spot>
      >,
    ),
  })
  .parse(LAYOUTS_JSON);

/** A standing tent as drawn: where it is, its turn about Y (door toward the river), its scale and shape. */
export interface PlacedTent {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  shape: (typeof TENT_SHAPES)[number];
}

/**
 * A layout spot of this tent in the world: position and turn. `scaled` spots (furniture) scale with the tent; the
 * claim stake and the frog keep their own size, so only their offset follows the tent's scale.
 */
export function layoutSpot(
  shape: (typeof TENT_SHAPES)[number],
  id: string,
  tent: { x: number; y: number; z: number; yaw: number; scale: number },
): { x: number; y: number; z: number; yaw: number } | null {
  const p = TENT_LAYOUTS.layouts[shape].find((s) => s.id === id);
  if (!p) return null;
  const [lx, ly, lz] = p.position;
  const c = Math.cos(tent.yaw),
    s = Math.sin(tent.yaw);
  // three's turn about +Y: local (x, z) goes to (x cos + z sin, −x sin + z cos)
  return {
    x: tent.x + (lx * c + lz * s) * tent.scale,
    y: tent.y + ly * tent.scale,
    z: tent.z + (-lx * s + lz * c) * tent.scale,
    yaw: tent.yaw + p.yaw,
  };
}

/** Where a tent's frog sits (on its lily pad, beside the door): client's frog card and the frog model use this. */
export const frogSpot = (
  shape: (typeof TENT_SHAPES)[number],
  tent: { x: number; y: number; z: number; yaw: number; scale: number },
): { x: number; y: number; z: number; yaw: number } =>
  layoutSpot(shape, 'frog-pad', tent) ?? { x: tent.x, y: tent.y, z: tent.z, yaw: tent.yaw };

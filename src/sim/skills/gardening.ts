// Gardening, minimal v1 hook (living-npcs.md §14.5e, §14.5c): plant a seed in a plot, water it, harvest when ripe.
// Untended plants wilt and then die. Rarer seeds need a higher gardening level or the planting may fail. Placement
// and claiming plots are the server's and client's. Pure and seeded.
import { z } from 'zod';
import type { ItemStack } from '../../../shared/items.ts';
import { SURVIVAL } from '../config.ts';
import type { Defs } from '../inventory.ts';
import type { Rng } from '../rng.ts';

const G = SURVIVAL.gardening;
const HOUR = 3_600_000;
const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(48);

/** What a seed grows into (content). The seed item's rarity sets the level it needs. */
export const CropDef = z.strictObject({
  seed: id,
  crop: id,
  growH: z
    .number()
    .positive()
    .max(24 * 60),
  yield: z
    .tuple([z.number().int().min(1).max(20), z.number().int().min(1).max(20)])
    .refine(([a, b]) => b >= a, 'yield is [min, max]'),
});
export type CropDef = z.infer<typeof CropDef>;

export interface Plot {
  id: string;
  /** The seed planted (its CropDef), if any. */
  seed?: string;
  plantedAt?: number;
  wateredAt?: number;
}

export type PlotStage = 'empty' | 'growing' | 'thirsty' | 'wilting' | 'dead' | 'ripe';

export function stage(plot: Plot, crop: CropDef | undefined, now: number): PlotStage {
  if (!plot.seed || plot.plantedAt === undefined || !crop) return 'empty';
  const dry = (now - (plot.wateredAt ?? plot.plantedAt)) / HOUR;
  if (dry >= G.deadAfterH) return 'dead';
  if (dry >= G.wiltAfterH) return 'wilting';
  if ((now - plot.plantedAt) / HOUR >= crop.growH) return 'ripe';
  return dry >= G.waterEveryH ? 'thirsty' : 'growing';
}

/** Chance a planting fails for this gardener (0 when their level is enough for the seed's rarity). */
export function failChance(defs: Defs, seed: string, gardening: number): number {
  const rarity = defs.get(seed)?.rarity ?? 'common';
  return Math.min(0.9, G.failPerLevel * Math.max(0, G.levelFor[rarity] - gardening));
}

export interface GardenResult {
  plot: Plot;
  found: ItemStack[];
  xp: number;
  reason?: 'occupied' | 'failed' | 'nothing planted' | 'not ripe' | 'dead';
}

/** Plants one seed (the caller removes it from the inventory either way: a failed planting uses it up). */
export function plant(
  plot: Plot,
  crop: CropDef,
  gardening: number,
  defs: Defs,
  now: number,
  rng: Rng,
): GardenResult {
  if (plot.seed) return { plot, found: [], xp: 0, reason: 'occupied' };
  if (rng.next() < failChance(defs, crop.seed, gardening))
    return { plot, found: [], xp: G.xp.tend, reason: 'failed' };
  return { plot: { id: plot.id, seed: crop.seed, plantedAt: now, wateredAt: now }, found: [], xp: G.xp.tend };
}

export function water(plot: Plot, crop: CropDef | undefined, now: number): GardenResult {
  const s = stage(plot, crop, now);
  if (s === 'empty') return { plot, found: [], xp: 0, reason: 'nothing planted' };
  if (s === 'dead') return { plot, found: [], xp: 0, reason: 'dead' };
  return { plot: { ...plot, wateredAt: now }, found: [], xp: G.xp.tend };
}

/** Harvests a ripe plot (the crop, sometimes a seed back) or clears a dead one; either way the plot is empty after. */
export function harvest(
  plot: Plot,
  crop: CropDef | undefined,
  defs: Defs,
  now: number,
  rng: Rng,
): GardenResult {
  const s = stage(plot, crop, now);
  const empty: Plot = { id: plot.id };
  if (s === 'dead') return { plot: empty, found: [], xp: 0, reason: 'dead' };
  if (s !== 'ripe' || !crop)
    return { plot, found: [], xp: 0, reason: s === 'empty' ? 'nothing planted' : 'not ripe' };
  const qty = crop.yield[0] + Math.floor(rng.next() * (crop.yield[1] - crop.yield[0] + 1));
  const found: ItemStack[] = [{ item: crop.crop, qty, madeAt: now }];
  if (rng.next() < G.seedBack) found.push({ item: crop.seed, qty: 1 });
  const rarity = defs.get(crop.seed)?.rarity ?? 'common';
  return { plot: empty, found, xp: G.xp.harvest + G.xp.perTier[rarity] };
}

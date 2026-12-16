// Simple hunting with the knife (survival.md §16.4): a player with a knife takes one creature they picked. The
// population model decides whether they may (seasons, the town's season cap, food species' floors); the creature's
// size (DNA) sets how much meat; meat is made now, so it spoils. Danger and wounds come later. Pure and seeded.
import { z } from 'zod';
import type { Inventory, ItemStack } from '../../../shared/items.ts';
import { SURVIVAL } from '../config.ts';
import type { GeneRules } from '../dna.ts';
import { hasTool, type Defs } from '../inventory.ts';
import { takeIndividual, type PopulationState } from '../population.ts';
import type { Rng } from '../rng.ts';

const id = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(48);

/** What one creature of a species gives (content, next to the species preset). */
export const HuntYield = z.strictObject({
  species: id,
  meat: id,
  /** Meat items for an average-sized creature; the individual's size scales it (Taken.meat ≈ 0.85–1.15). */
  meatQty: z.number().int().min(1).max(20),
  /** Other products (hide, shell, glands, spores): each with a chance. */
  drops: z
    .array(
      z.strictObject({ item: id, qty: z.number().int().min(1).max(10), chance: z.number().min(0).max(1) }),
    )
    .max(8)
    .default([]),
});
export type HuntYield = z.infer<typeof HuntYield>;

export interface HuntResult {
  population: PopulationState;
  found: ItemStack[];
  xp: number;
  /** The colour form it showed, for rare-form drops later (dnaForms.ts). */
  form?: string;
  /** Why not: no knife, out of season, the town's cap, a food floor, or it's gone. */
  reason?: string;
}

export function hunt(
  population: PopulationState,
  inventory: Inventory,
  y: HuntYield,
  individualId: number,
  now: number,
  genes: GeneRules,
  defs: Defs,
  rng: Rng,
): HuntResult {
  if (!hasTool(inventory, SURVIVAL.hunting.action, defs))
    return { population, found: [], xp: 0, reason: 'no knife' };
  const r = takeIndividual(population, y.species, individualId, now, genes);
  if (!r.taken) return { population, found: [], xp: 0, reason: r.reason ?? 'not here' };
  const found: ItemStack[] = [
    { item: y.meat, qty: Math.max(1, Math.round(y.meatQty * r.taken.meat)), madeAt: now },
  ];
  for (const d of y.drops) if (rng.next() < d.chance) found.push({ item: d.item, qty: d.qty, madeAt: now });
  return {
    population: r.state,
    found,
    xp: SURVIVAL.hunting.xp,
    ...(r.taken.form && { form: r.taken.form }),
  };
}

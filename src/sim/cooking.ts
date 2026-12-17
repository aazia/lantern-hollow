// Cooking (survival.md §16.3: cooked food is better than raw). Recipes are data (content/rules/cooking.json): one of
// an item, named or matched by tags, becomes a cooked item at a fire. Pure: where the fires are is the server's
// business (the town's fire places; your own tent's fire is off until a story unlocks it); this decides what cooks
// into what.
import { z } from 'zod';
import { freshness, type ItemDef, type ItemStack } from '../../shared/items.ts';

const slug = z
  .string()
  .regex(/^[a-z][a-z0-9-]*$/)
  .max(40);

export const Recipe = z.strictObject({
  id: slug,
  /** What goes on the fire: one of this item, or of any item carrying all these tags. */
  from: z.union([z.strictObject({ item: slug }), z.strictObject({ tags: z.array(slug).min(1).max(4) })]),
  to: z.strictObject({ item: slug, qty: z.number().int().min(1).max(10) }),
});
export type Recipe = z.infer<typeof Recipe>;

export const CookingFile = z.object({ recipes: z.array(Recipe).max(100) });

export type Cooking = readonly Recipe[];

/** Cross-checks the recipes against the items: every output exists and is food, ids are unique, nothing matches two. */
export function checkCooking(recipes: Cooking, defs: ReadonlyMap<string, ItemDef>): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const r of recipes) {
    if (ids.has(r.id)) errors.push(`cooking: recipe "${r.id}" is listed twice`);
    ids.add(r.id);
    const out = defs.get(r.to.item);
    if (!out) errors.push(`cooking ${r.id}: no item "${r.to.item}"`);
    else if (!out.food) errors.push(`cooking ${r.id}: "${r.to.item}" isn't food`);
    if ('item' in r.from && !defs.has(r.from.item)) errors.push(`cooking ${r.id}: no item "${r.from.item}"`);
    if ('tags' in r.from && ![...defs.values()].some((d) => matches(r, d)))
      errors.push(`cooking ${r.id}: no item has all of ${r.from.tags.join(', ')}`);
  }
  for (const d of defs.values()) {
    const hits = recipes.filter((r) => matches(r, d));
    if (hits.length > 1)
      errors.push(`cooking: "${d.id}" cooks two ways (${hits.map((r) => r.id).join(', ')})`);
  }
  return errors;
}

function matches(r: Recipe, d: ItemDef): boolean {
  return 'item' in r.from ? r.from.item === d.id : r.from.tags.every((t) => d.tags.includes(t));
}

/** The recipe for this item, if it cooks. */
export function recipeFor(recipes: Cooking, def: ItemDef | undefined): Recipe | undefined {
  return def ? recipes.find((r) => matches(r, def)) : undefined;
}

export type CookResult = { from: ItemStack; to: ItemStack } | { error: 'cannot cook that' | 'rotten' };

/** Cooking one of this stack: what comes off the fire (fresh, made now). */
export function cookOne(
  recipes: Cooking,
  defs: ReadonlyMap<string, ItemDef>,
  stack: ItemStack,
  now: number,
): CookResult {
  const def = defs.get(stack.item);
  const r = recipeFor(recipes, def);
  if (!def || !r) return { error: 'cannot cook that' };
  if (freshness(def, stack, now) === 'rotten') return { error: 'rotten' };
  return { from: { ...stack, qty: 1 }, to: { item: r.to.item, qty: r.to.qty, madeAt: now } };
}

/** The bag slots that can be cooked now, for the A-menu (client). */
export function cookable(
  recipes: Cooking,
  defs: ReadonlyMap<string, ItemDef>,
  bag: readonly ItemStack[],
  now: number,
): { slot: number; item: string; to: string }[] {
  const out: { slot: number; item: string; to: string }[] = [];
  bag.forEach((s, slot) => {
    const r = cookOne(recipes, defs, s, now);
    if (!('error' in r)) out.push({ slot, item: s.item, to: r.to.item });
  });
  return out;
}

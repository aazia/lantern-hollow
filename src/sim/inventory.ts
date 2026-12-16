// Inventory operations (survival.md §16.3–16.5): add with stacking, remove, and what food is worth now. Pure; item
// definitions come from content (shared/items.ts validates them). The tent pantry is an Inventory too.
import { freshness, type Inventory, type ItemDef, type ItemStack } from '../../shared/items.ts';
import { SURVIVAL } from './config.ts';

export type Defs = ReadonlyMap<string, ItemDef>;

const HOUR = 3_600_000;

/** Spoilable food keeps its batch hour (so freshness stays per batch); anything else drops madeAt. */
function normal(def: ItemDef, s: ItemStack): ItemStack {
  if (def.food?.spoils && s.madeAt !== undefined)
    return { item: s.item, qty: s.qty, madeAt: Math.floor(s.madeAt / HOUR) * HOUR };
  return { item: s.item, qty: s.qty };
}

/**
 * Adds stacks to an inventory: tops up matching stacks (same item, same batch hour) to the item's stack size, then
 * opens new slots while there is room. Returns the new inventory and whatever didn't fit. Unknown items don't fit.
 */
export function addItems(
  inv: Inventory,
  incoming: readonly ItemStack[],
  defs: Defs,
): { inv: Inventory; overflow: ItemStack[] } {
  const items = inv.items.map((s) => ({ ...s }));
  const overflow: ItemStack[] = [];
  for (const raw of incoming) {
    const def = defs.get(raw.item);
    if (!def || raw.qty < 1) {
      if (raw.qty >= 1) overflow.push(raw);
      continue;
    }
    const s = normal(def, raw);
    let left = s.qty;
    for (const slot of items) {
      if (left === 0) break;
      if (slot.item !== s.item || slot.madeAt !== s.madeAt || slot.qty >= def.stack) continue;
      const put = Math.min(left, def.stack - slot.qty);
      slot.qty += put;
      left -= put;
    }
    while (left > 0 && items.length < inv.capacity) {
      const put = Math.min(left, def.stack);
      items.push({ ...s, qty: put });
      left -= put;
    }
    if (left > 0) overflow.push({ ...s, qty: left });
  }
  return { inv: { capacity: inv.capacity, items }, overflow };
}

/** Takes qty from one slot (all of it if qty is more); an emptied slot is removed. */
export function removeAt(
  inv: Inventory,
  index: number,
  qty: number,
): { inv: Inventory; removed?: ItemStack } {
  const slot = inv.items[index];
  if (!slot || qty < 1) return { inv };
  const n = Math.min(qty, slot.qty);
  const items = inv.items.map((s) => ({ ...s }));
  if (n === slot.qty) items.splice(index, 1);
  else items[index] = { ...slot, qty: slot.qty - n };
  return { inv: { capacity: inv.capacity, items }, removed: { ...slot, qty: n } };
}

/** Removes up to qty of an item across slots, oldest batch first. Returns how many were removed. */
export function removeItem(inv: Inventory, item: string, qty: number): { inv: Inventory; removed: number } {
  let left = qty;
  const order = inv.items
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.item === item)
    .sort((a, b) => (a.s.madeAt ?? 0) - (b.s.madeAt ?? 0));
  const take = new Map<number, number>();
  for (const { s, i } of order) {
    if (left === 0) break;
    const n = Math.min(left, s.qty);
    take.set(i, n);
    left -= n;
  }
  const items = inv.items.map((s, i) => ({ ...s, qty: s.qty - (take.get(i) ?? 0) })).filter((s) => s.qty > 0);
  return { inv: { capacity: inv.capacity, items }, removed: qty - left };
}

export const countOf = (inv: Inventory, item: string): number =>
  inv.items.reduce((n, s) => n + (s.item === item ? s.qty : 0), 0);

/** Does the inventory hold a tool with this action (e.g. a knife: "butcher")? */
export const hasTool = (inv: Inventory, action: string, defs: Defs): boolean =>
  inv.items.some((s) => defs.get(s.item)?.tool?.actions.includes(action));

/** What eating one of this stack would do now: hunger restored and risk, or null (not food, or rotten). */
export function foodValue(
  def: ItemDef,
  stack: ItemStack,
  now: number,
): { hunger: number; risk: number } | null {
  if (!def.food) return null;
  const f = freshness(def, stack, now);
  if (f === 'rotten') return null;
  const stale = f === 'stale';
  return {
    hunger: def.food.hunger * (stale ? SURVIVAL.food.staleValue : 1),
    risk: Math.min(1, def.food.risk * (stale ? SURVIVAL.food.staleRisk : 1)),
  };
}

/**
 * The slot to eat first: safe food before risky, then the most filling now, then the oldest batch (so food isn't
 * wasted). -1 when nothing is edible.
 */
export function pickBestFood(inv: Inventory, defs: Defs, now: number): number {
  let best = -1;
  let key: [number, number, number] = [0, 0, 0];
  inv.items.forEach((s, i) => {
    const def = defs.get(s.item);
    const v = def && foodValue(def, s, now);
    // Never lethal food (the pantry eats for you while you're away; time away never kills).
    if (!v || v.hunger <= 0 || def.food?.lethal) return;
    const k: [number, number, number] = [v.risk > 0 ? 0 : 1, v.hunger, -(s.madeAt ?? 0)];
    if (
      best < 0 ||
      k[0] > key[0] ||
      (k[0] === key[0] && (k[1] > key[1] || (k[1] === key[1] && k[2] > key[2])))
    ) {
      best = i;
      key = k;
    }
  });
  return best;
}

/** Stacks that have gone rotten by now (to clear out, and to report on return). */
export function rottenStacks(inv: Inventory, defs: Defs, now: number): number[] {
  const out: number[] = [];
  inv.items.forEach((s, i) => {
    const def = defs.get(s.item);
    if (def && freshness(def, s, now) === 'rotten') out.push(i);
  });
  return out;
}

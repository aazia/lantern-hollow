// Hunger (survival.md §16.2–16.3): falls while you play, at 10% while you're away; the tent pantry feeds you while
// you're away, best food first. Offline hunger never kills: it stops at near death (→ the bedside scene). Online,
// at 0 for too long, you die (→ the ghost state, §16.6). Pure and seeded: time and randomness are passed in.
import type { Inventory, ItemStack } from '../../shared/items.ts';
import { SURVIVAL } from './config.ts';
import { foodValue, pickBestFood, removeAt, rottenStacks, type Defs } from './inventory.ts';
import type { Rng } from './rng.ts';

const H = SURVIVAL.hunger;
const HOUR = 3_600_000;

export interface Needs {
  /** 0 (starving) … 100 (full). */
  hunger: number;
  /** Online only: when hunger reached 0 (the starve timer). */
  zeroSince?: number;
  /** Came back from time away at 0: the bedside scene runs on the next login (§16.2). */
  nearDeath?: boolean;
  /** Recent meals of lethal food (the bluewart), kept only within their window. */
  lethal?: { item: string; at: number }[];
}

export type HungerBand = 'fed' | 'peckish' | 'hungry' | 'starving';

/** Hunger lost per real hour while playing; offline is offlineFactor of it. */
export const ONLINE_PER_H = H.max / H.onlineEmptyH;
export const OFFLINE_PER_H = ONLINE_PER_H * H.offlineFactor;

export function band(hunger: number): HungerBand {
  if (hunger <= H.bands.starving) return 'starving';
  if (hunger <= H.bands.hungry) return 'hungry';
  if (hunger <= H.bands.peckish) return 'peckish';
  return 'fed';
}

export const fullNeeds = (): Needs => ({ hunger: H.max });

/**
 * Playing for dtMs up to `now`. At 0 the starve timer runs from the moment hunger reached 0; after starveAfterMin,
 * `died` (the server turns it into the ghost state, §16.6).
 */
export function tickOnline(n: Needs, dtMs: number, now: number): { needs: Needs; died: boolean } {
  const dtH = Math.max(0, dtMs) / HOUR;
  const hunger = n.hunger - ONLINE_PER_H * dtH;
  if (hunger > 0) return { needs: { ...n, hunger, zeroSince: undefined }, died: false };
  // When it hit 0 inside this step (or earlier, if it was already 0).
  const zeroSince = n.zeroSince ?? now - Math.round((-hunger / ONLINE_PER_H) * HOUR);
  const died = now - zeroSince >= H.starveAfterMin * 60_000;
  return { needs: { ...n, hunger: 0, zeroSince }, died };
}

export interface Ate {
  needs: Needs;
  /** Hunger restored. */
  gained: number;
  /** Alien biology (§16.3): it disagreed with you. Effects come later. */
  ill: boolean;
  /** Lethal food killed you (too many in its window, or one while weak): the server starts the ghost state. */
  died?: boolean;
}

/** Eats one of this stack now; null if it isn't food or has rotted. Eating stops the starve timer. */
export function eat(n: Needs, defs: Defs, stack: ItemStack, now: number, rng: Rng): Ate | null {
  const def = defs.get(stack.item);
  const v = def && foodValue(def, stack, now);
  if (!v) return null;
  const hunger = Math.min(H.max, n.hunger + v.hunger);
  const ill = v.risk > 0 && rng.next() < v.risk;
  const needs: Needs = { hunger };
  if (n.nearDeath && hunger <= H.bands.hungry) needs.nearDeath = true;
  const lethal = def.food?.lethal;
  // Keep only lethal meals still inside some window (a week at most), then add this one.
  const recent = (n.lethal ?? []).filter((m) => now - m.at < 7 * 24 * HOUR);
  if (!lethal) {
    if (recent.length) needs.lethal = recent;
    return { needs, gained: hunger - n.hunger, ill };
  }
  needs.lethal = [...recent, { item: stack.item, at: now }];
  const inWindow = needs.lethal.filter(
    (m) => m.item === stack.item && now - m.at < lethal.windowH * HOUR,
  ).length;
  // Weak: near death, or starving before this meal.
  const weak = !!n.nearDeath || band(n.hunger) === 'starving';
  const died = inWindow >= lethal.count || (lethal.whenWeak && weak);
  return { needs, gained: hunger - n.hunger, ill, ...(died && { died: true }) };
}

export interface Away {
  needs: Needs;
  pantry: Inventory;
  /** What the pantry fed you, in order. */
  eaten: ItemStack[];
  /** Stacks that rotted while you were away (cleared out of the pantry). */
  rotted: ItemStack[];
  /** How many of the meals disagreed with you. */
  ill: number;
  band: HungerBand;
  /** What to tell the player on return, if anything (§16.2: a gentle warning first). */
  warning?: 'nearDeath' | 'starving' | 'hungry';
}

/**
 * Time away from fromMs to toMs (stepped hourly, deterministic): hunger falls at the offline rate; whenever it is
 * below pantry.eatBelow the best food in the tent pantry is eaten, one at a time; food spoils on its own clock. At 0
 * it stops: near death, never death.
 */
export function catchUp(
  n: Needs,
  pantry: Inventory,
  defs: Defs,
  fromMs: number,
  toMs: number,
  rng: Rng,
): Away {
  let needs: Needs = { hunger: n.hunger, ...(n.nearDeath && { nearDeath: true }) };
  let inv = pantry;
  const eaten: ItemStack[] = [];
  let ill = 0;
  const step = SURVIVAL.pantry.stepH * HOUR;
  for (let t = fromMs; t < toMs;) {
    const next = Math.min(toMs, t + step);
    needs.hunger = Math.max(0, needs.hunger - (OFFLINE_PER_H * (next - t)) / HOUR);
    t = next;
    while (needs.hunger < SURVIVAL.pantry.eatBelow) {
      const i = pickBestFood(inv, defs, t);
      const stack = inv.items[i];
      if (!stack) break;
      const ate = eat(needs, defs, stack, t, rng);
      if (!ate) break;
      needs = ate.needs;
      if (ate.ill) ill++;
      inv = removeAt(inv, i, 1).inv;
      const last = eaten.at(-1);
      if (last && last.item === stack.item && last.madeAt === stack.madeAt) last.qty++;
      else
        eaten.push({ item: stack.item, qty: 1, ...(stack.madeAt !== undefined && { madeAt: stack.madeAt }) });
    }
    if (needs.hunger <= 0) needs = { hunger: 0, nearDeath: true };
  }
  const gone = new Set(rottenStacks(inv, defs, toMs));
  const rotted = inv.items.filter((_, i) => gone.has(i));
  inv = { capacity: inv.capacity, items: inv.items.filter((_, i) => !gone.has(i)) };
  const b = band(needs.hunger);
  const warning = needs.nearDeath ? 'nearDeath' : b === 'starving' || b === 'hungry' ? b : undefined;
  return { needs, pantry: inv, eaten, rotted, ill, band: b, ...(warning && { warning }) };
}

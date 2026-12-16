// Hunger, eating, the tent pantry and spoilage (src/sim/needs.ts, src/sim/inventory.ts; survival.md §16.2–16.5).
import { describe, it, expect } from 'vitest';
import { freshness, type Inventory, type ItemStack } from '../../shared/items.ts';
import { SURVIVAL } from '../../src/sim/config.ts';
import { addItems, countOf, foodValue, pickBestFood, removeItem } from '../../src/sim/inventory.ts';
import { band, catchUp, eat, fullNeeds, tickOnline, type Needs } from '../../src/sim/needs.ts';
import { createRng } from '../../src/sim/rng.ts';
import { DAY, DEFS, HOUR, T0 } from './fixtures/survival.ts';

const def = (id: string) =>
  DEFS.get(id) ??
  (() => {
    throw new Error(id);
  })();
const inv = (items: ItemStack[], capacity = 12): Inventory => ({ capacity, items });
const empty = inv([]);

/** Hours of play until hunger reaches 0, minute by minute. */
function hoursOnlineToEmpty(n: Needs): number {
  let t = T0;
  while (n.hunger > 0) {
    t += 60_000;
    n = tickOnline(n, 60_000, t).needs;
  }
  return (t - T0) / HOUR;
}

describe('hunger online', () => {
  it('a full stomach empties in about 7.2 hours of play', () => {
    expect(hoursOnlineToEmpty(fullNeeds())).toBeCloseTo(SURVIVAL.hunger.onlineEmptyH, 1);
  });

  it('warning bands', () => {
    expect([90, 40, 20, 5, 0].map(band)).toEqual(['fed', 'peckish', 'hungry', 'starving', 'starving']);
  });

  it('at 0 for 30 minutes you die; eating in time stops the timer', () => {
    let n: Needs = { hunger: 1 };
    let t = T0;
    let died = false;
    let minutes = 0;
    while (!died) {
      t += 60_000;
      minutes++;
      ({ needs: n, died } = tickOnline(n, 60_000, t));
    }
    // 1 hunger lasts about 4.3 minutes, then 30 at zero
    expect(minutes).toBeGreaterThanOrEqual(34);
    expect(minutes).toBeLessThanOrEqual(36);

    let m: Needs = { hunger: 0, zeroSince: T0 };
    m = tickOnline(m, 20 * 60_000, T0 + 20 * 60_000).needs;
    const ate = eat(m, DEFS, { item: 'dried-berries', qty: 1 }, T0 + 20 * 60_000, createRng('e'));
    expect(ate?.needs.zeroSince).toBeUndefined();
    expect(tickOnline(ate!.needs, 20 * 60_000, T0 + 40 * 60_000).died).toBe(false);
  });

  it('one long step that crosses 0 starts the timer when hunger actually hit 0', () => {
    const r = tickOnline({ hunger: 10 }, 2 * HOUR, T0 + 2 * HOUR);
    // 10 hunger lasts 0.72 h: at 0 for 1.28 h > 30 minutes
    expect(r.died).toBe(true);
    expect(r.needs.zeroSince).toBe(T0 + Math.round(0.72 * HOUR));
  });
});

describe('time away', () => {
  it('a full stomach lasts about 3 real days offline, then stops at near death, never death', () => {
    const r = catchUp(fullNeeds(), empty, DEFS, T0, T0 + 71 * HOUR, createRng('a'));
    expect(r.needs.hunger).toBeGreaterThan(0);
    expect(r.needs.nearDeath).toBeUndefined();
    const r2 = catchUp(fullNeeds(), empty, DEFS, T0, T0 + 73 * HOUR, createRng('a'));
    expect(r2.needs).toEqual({ hunger: 0, nearDeath: true });
    expect(r2.warning).toBe('nearDeath');
    // A month away is the same: near death, not dead.
    const r3 = catchUp(fullNeeds(), empty, DEFS, T0, T0 + 30 * DAY, createRng('a'));
    expect(r3.needs).toEqual({ hunger: 0, nearDeath: true });
  });

  it('the pantry stretches it: food that keeps adds its hunger worth of time', () => {
    // 10 dried berries = 200 hunger ≈ 144 more hours at 1.39 an hour
    const pantry = inv([{ item: 'dried-berries', qty: 10 }]);
    const r = catchUp(fullNeeds(), pantry, DEFS, T0, T0 + 200 * HOUR, createRng('b'));
    expect(r.eaten).toEqual([{ item: 'dried-berries', qty: 10 }]);
    expect(r.needs.hunger).toBeGreaterThan(0);
    expect(r.needs.hunger).toBeLessThan(40);
    const r2 = catchUp(fullNeeds(), pantry, DEFS, T0, T0 + 220 * HOUR, createRng('b'));
    expect(r2.needs.nearDeath).toBe(true);
  });

  it('best food first: safe before risky, then the most filling; rotten food is never eaten and is cleared', () => {
    const pantry = inv([
      { item: 'bittercap', qty: 3 },
      { item: 'dried-berries', qty: 1 },
      { item: 'stew', qty: 1, madeAt: T0 },
      { item: 'puffhopper-meat', qty: 2, madeAt: T0 },
    ]);
    // First meal around hour 43: the stew is stale (24 h) but still worth 25 > berries' 20; meat has rotted at 36 h.
    expect(pickBestFood(pantry, DEFS, T0 + 43 * HOUR)).toBe(2);
    const r = catchUp(fullNeeds(), pantry, DEFS, T0, T0 + 120 * HOUR, createRng('c'));
    expect(r.eaten.map((e) => e.item)).toEqual(['stew', 'dried-berries', 'bittercap']);
    expect(r.rotted).toEqual([{ item: 'puffhopper-meat', qty: 2, madeAt: T0 }]);
    expect(countOf(r.pantry, 'puffhopper-meat')).toBe(0);
  });

  it('is deterministic (risky meals roll on the seeded rng)', () => {
    const pantry = inv([{ item: 'bittercap', qty: 20 }]);
    const a = catchUp(fullNeeds(), pantry, DEFS, T0, T0 + 20 * DAY, createRng('d'));
    const b = catchUp(fullNeeds(), pantry, DEFS, T0, T0 + 20 * DAY, createRng('d'));
    expect(a).toEqual(b);
    expect(a.ill).toBeGreaterThan(0);
  });
});

describe('food and spoilage', () => {
  it('fresh → stale → rotten at the defined hours; stale is worth half and twice as risky', () => {
    const meat = { item: 'puffhopper-meat', qty: 1, madeAt: T0 };
    const at = (h: number) => freshness(def('puffhopper-meat'), meat, T0 + h * HOUR);
    expect([at(0), at(11.9), at(12), at(35.9), at(36)]).toEqual([
      'fresh',
      'fresh',
      'stale',
      'stale',
      'rotten',
    ]);
    expect(foodValue(def('puffhopper-meat'), meat, T0)).toEqual({ hunger: 15, risk: 0.05 });
    expect(foodValue(def('puffhopper-meat'), meat, T0 + 20 * HOUR)).toEqual({ hunger: 7.5, risk: 0.1 });
    expect(foodValue(def('puffhopper-meat'), meat, T0 + 40 * HOUR)).toBeNull();
    expect(eat({ hunger: 50 }, DEFS, meat, T0 + 40 * HOUR, createRng('x'))).toBeNull();
  });

  it('eating caps at full; near death clears once hunger is past "hungry"', () => {
    const r = eat({ hunger: 95 }, DEFS, { item: 'stew', qty: 1, madeAt: T0 }, T0, createRng('y'));
    expect(r?.needs.hunger).toBe(100);
    expect(r?.gained).toBe(5);
    const nd = eat(
      { hunger: 0, nearDeath: true },
      DEFS,
      { item: 'glowcap', qty: 1, madeAt: T0 },
      T0,
      createRng('y'),
    );
    expect(nd?.needs.nearDeath).toBe(true);
    const ok = eat(
      { hunger: 0, nearDeath: true },
      DEFS,
      { item: 'stew', qty: 1, madeAt: T0 },
      T0,
      createRng('y'),
    );
    expect(ok?.needs.nearDeath).toBeUndefined();
  });
});

describe('inventory', () => {
  it('stacks up to the item limit, opens slots while there is room, and returns the overflow', () => {
    const r = addItems(
      inv([{ item: 'stew', qty: 4, madeAt: T0 }], 2),
      [{ item: 'stew', qty: 8, madeAt: T0 + 60_000 }],
      DEFS,
    );
    // same batch hour: tops up to 5, then one new slot of 5, then 2 don't fit
    expect(r.inv.items).toEqual([
      { item: 'stew', qty: 5, madeAt: T0 },
      { item: 'stew', qty: 5, madeAt: T0 },
    ]);
    expect(r.overflow).toEqual([{ item: 'stew', qty: 2, madeAt: T0 }]);
  });

  it('keeps batches apart for spoilable food, merges everything else, refuses unknown items', () => {
    const r = addItems(
      empty,
      [
        { item: 'stew', qty: 1, madeAt: T0 },
        { item: 'stew', qty: 1, madeAt: T0 + 2 * HOUR },
        { item: 'twig', qty: 2, madeAt: T0 },
        { item: 'twig', qty: 3, madeAt: T0 + DAY },
        { item: 'nope', qty: 1 },
      ],
      DEFS,
    );
    expect(r.inv.items).toEqual([
      { item: 'stew', qty: 1, madeAt: T0 },
      { item: 'stew', qty: 1, madeAt: T0 + 2 * HOUR },
      { item: 'twig', qty: 5 },
    ]);
    expect(r.overflow).toEqual([{ item: 'nope', qty: 1 }]);
  });

  it('removes the oldest batch first', () => {
    const r = removeItem(
      inv([
        { item: 'stew', qty: 2, madeAt: T0 + HOUR },
        { item: 'stew', qty: 2, madeAt: T0 },
      ]),
      'stew',
      3,
    );
    expect(r.removed).toBe(3);
    expect(r.inv.items).toEqual([{ item: 'stew', qty: 1, madeAt: T0 + HOUR }]);
  });
});

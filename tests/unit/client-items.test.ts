// The client's item stand-ins are valid against the shared schema, and the bag shows spoilage the shared way (§16.5).
import { describe, expect, it } from 'vitest';
import { checkInventory, checkItems } from '../../shared/items.ts';
import { ITEMS, freshness, stubInventory, type ItemDef } from '../../src/ui/items.ts';

const H = 3_600_000;

describe('client items', () => {
  it('the stand-in definitions and inventories pass the shared checks', () => {
    expect(checkItems([...ITEMS.values()]).errors).toEqual([]);
    expect(checkInventory(stubInventory(true), ITEMS)).toEqual([]);
    expect(checkInventory(stubInventory(false), ITEMS)).toEqual([]);
  });
  it('freshness is the shared one: fresh, stale, rotten by hours since madeAt', () => {
    const berry = {
      ...[...ITEMS.values()][0],
      id: 'berry',
      kind: 'food',
      food: { hunger: 5, energy: 0, risk: 0, spoils: { staleAfterH: 24, rottenAfterH: 72 } },
    } as ItemDef;
    expect(freshness(berry, { item: 'berry', qty: 1, madeAt: 0 }, 23 * H)).toBe('fresh');
    expect(freshness(berry, { item: 'berry', qty: 1, madeAt: 0 }, 24 * H)).toBe('stale');
    expect(freshness(berry, { item: 'berry', qty: 1, madeAt: 0 }, 72 * H)).toBe('rotten');
  });
});

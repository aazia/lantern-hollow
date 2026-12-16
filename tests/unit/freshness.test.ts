// Spoilage as the inventory shows it (§16.5): the client's freshness() matches shared/items.ts (PR #49).
import { describe, expect, it } from 'vitest';
import { freshness, type ItemDef } from '../../src/ui/items.ts';

const H = 3_600_000;
const berry: ItemDef = {
  id: 'berry',
  name: 'Berry',
  description: 'x',
  kind: 'food',
  rarity: 'common',
  stack: 20,
  tags: [],
  tradable: true,
  food: { hunger: 5, energy: 0, risk: 0, spoils: { staleAfterH: 24, rottenAfterH: 72 } },
};
const rock: ItemDef = { ...berry, id: 'rock', kind: 'material', food: undefined };

describe('freshness', () => {
  it('fresh, then stale, then rotten by real hours since madeAt', () => {
    expect(freshness(berry, { item: 'berry', qty: 1, madeAt: 0 }, 23 * H)).toBe('fresh');
    expect(freshness(berry, { item: 'berry', qty: 1, madeAt: 0 }, 24 * H)).toBe('stale');
    expect(freshness(berry, { item: 'berry', qty: 1, madeAt: 0 }, 72 * H)).toBe('rotten');
  });
  it('things that do not spoil, or have no madeAt, stay fresh', () => {
    expect(freshness(rock, { item: 'rock', qty: 1, madeAt: 0 }, 999 * H)).toBe('fresh');
    expect(freshness(berry, { item: 'berry', qty: 1 }, 999 * H)).toBe('fresh');
  });
});

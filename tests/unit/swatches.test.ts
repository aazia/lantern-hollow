// The curated settler-creation swatches (content/rules/swatches.json, settler-creation.md §6):
// every one is inside the hollow's colour range the server checks, names are unique, and each
// group has a real choice.
import { describe, it, expect } from 'vitest';
import SW from '../../content/rules/swatches.json' with { type: 'json' };
import { colourOk } from '../../shared/settler.ts';

const GROUPS = ['skin', 'flush', 'eye', 'hair', 'glow', 'cloth'] as const;

describe('settler swatches', () => {
  it('has every group, each with 8 to 20 named swatches', () => {
    for (const g of GROUPS) {
      const list = SW[g];
      expect(list.length, g).toBeGreaterThanOrEqual(8);
      expect(list.length, g).toBeLessThanOrEqual(20);
      expect(new Set(list.map((s) => s.name)).size, g).toBe(list.length);
      expect(new Set(list.map((s) => s.hex)).size, g).toBe(list.length);
    }
  });

  it('every swatch is inside the range the server accepts (glow: the warm range)', () => {
    for (const g of GROUPS)
      for (const s of SW[g]) expect(colourOk(s.hex, g === 'glow'), `${g}/${s.name} ${s.hex}`).toBe(true);
  });
});

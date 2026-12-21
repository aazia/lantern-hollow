// Foliage thinning and the solid-plant height (content/world/foliage.json, src/core/thin.ts).
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import FOLIAGE from '../../content/world/foliage.json' with { type: 'json' };
import { keepAt, posHash, saltOf } from '../../src/core/thin.ts';

const rate = z.number().min(0).max(1);
const Schema = z
  .object({
    about: z.string(),
    keep: z.object({
      grass: rate,
      arrivalGrass: rate,
      ferns: rate,
      spikes: rate,
      vines: rate,
      reeds: rate,
    }),
    grassHeight: rate,
    stemGap: z.number().min(0).max(5),
    solidFrom: z.number().positive().max(5),
  })
  .strict();

const grid = (n: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) out.push([((i * 7.31) % 120) - 60, ((i * 3.17) % 380) - 190]);
  return out;
};

describe('foliage thinning', () => {
  it('foliage.json is valid, and thins only "a little" (grass by half: Azia)', () => {
    const f = Schema.parse(FOLIAGE);
    for (const [layer, v] of Object.entries(f.keep))
      expect(v).toBeGreaterThanOrEqual(/grass/i.test(layer) ? 0.3 : 0.6);
  });
  it('the hash is in [0, 1) and the same every time', () => {
    for (const [x, z] of grid(500)) {
      const h = posHash(x, z, 3);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
      expect(posHash(x, z, 3)).toBe(h);
    }
  });
  it('keeps about the rate asked for', () => {
    const pts = grid(20000);
    for (const r of [0.7, 0.75, 0.8]) {
      const kept = pts.filter(([x, z]) => keepAt(x, z, r, saltOf('grass'))).length / pts.length;
      expect(Math.abs(kept - r)).toBeLessThan(0.02);
    }
  });
  it('rate 1 keeps all, rate 0 keeps none', () => {
    for (const [x, z] of grid(200)) {
      expect(keepAt(x, z, 1, 5)).toBe(true);
      expect(keepAt(x, z, 0, 5)).toBe(false);
    }
  });
  it('layers drop different spots (their own salts)', () => {
    const pts = grid(5000);
    const a = pts.map(([x, z]) => keepAt(x, z, 0.7, saltOf('grass')));
    const b = pts.map(([x, z]) => keepAt(x, z, 0.7, saltOf('ferns')));
    expect(saltOf('grass')).not.toBe(saltOf('ferns'));
    const same = a.filter((v, i) => v === b[i]).length / pts.length;
    expect(same).toBeLessThan(0.7); // independent at 0.7 each: about 0.58 agree
  });
});

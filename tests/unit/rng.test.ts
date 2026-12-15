import { describe, expect, it } from 'vitest';
import { createRng } from '../../src/sim/rng.ts';

describe('seeded rng', () => {
  it('same seed gives the same stream', () => {
    const a = createRng('hollow'),
      b = createRng('hollow');
    expect(Array.from({ length: 50 }, a.next)).toEqual(Array.from({ length: 50 }, b.next));
  });
  it('different seeds differ', () => {
    expect(createRng('a').next()).not.toEqual(createRng('b').next());
  });
  it('saved state resumes the same stream (DO restart)', () => {
    const a = createRng('x');
    for (let i = 0; i < 10; i++) a.next();
    const b = createRng(a.state());
    expect(Array.from({ length: 20 }, a.next)).toEqual(Array.from({ length: 20 }, b.next));
  });
  it('stays in range', () => {
    const r = createRng('range');
    for (let i = 0; i < 2000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(r.int(7)).toBeLessThan(7);
    }
  });
});

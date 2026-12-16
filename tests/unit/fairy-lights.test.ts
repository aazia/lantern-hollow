// Fairy lights between giants (content/world/fairy-lights.json, picked by tools/world/fairy-lights.ts): the data is
// well formed and every strand joins two giants that stand in the world (their stem circles in colliders.json).
import { describe, expect, it } from 'vitest';
import FL from '../../content/world/fairy-lights.json' with { type: 'json' };
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };

const HOOK = /^light_hook_0[0-7]$/;
const circles = (COLLIDERS as { kind?: string; x: number; z: number; r: number; y0?: number }[]).filter(
  (c) => c.y0 === undefined,
);
const standsAt = ([x, z]: number[]): boolean =>
  circles.some((c) => Math.hypot(c.x - (x ?? 0), c.z - (z ?? 0)) < 0.05);

describe('fairy lights', () => {
  it('has its settings, and no more strands than its count', () => {
    expect(FL.count).toBeGreaterThan(0);
    expect(FL.pairs.length).toBeLessThanOrEqual(FL.count);
    expect(FL.clear.routes).toBeGreaterThanOrEqual(FL.clear.ground);
    for (const c of FL.look.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it('joins two different giants that stand in the world, rim hook to rim hook, with a sag', () => {
    for (const p of FL.pairs) {
      expect(p.a).not.toEqual(p.b);
      expect(standsAt(p.a), `giant at ${p.a}`).toBe(true);
      expect(standsAt(p.b), `giant at ${p.b}`).toBe(true);
      expect(p.from).toMatch(HOOK);
      expect(p.to).toMatch(HOOK);
      expect(p.sag).toBeGreaterThan(0);
    }
  });
  it('gives no giant more than two strands, and never two on one hook', () => {
    const n = new Map<string, number>(),
      hooks = new Set<string>();
    for (const p of FL.pairs)
      for (const [g, h] of [
        [p.a, p.from],
        [p.b, p.to],
      ] as [number[], string][]) {
        const k = g.join(',');
        n.set(k, (n.get(k) ?? 0) + 1);
        expect(hooks.has(`${k}:${h}`), `${k} ${h}`).toBe(false);
        hooks.add(`${k}:${h}`);
      }
    for (const v of n.values()) expect(v).toBeLessThanOrEqual(2);
  });
});

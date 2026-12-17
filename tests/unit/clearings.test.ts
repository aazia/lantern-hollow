// The chess boards' clearings (src/core/clearings.ts, content/world/clearings.json; decisions
// 2026-12-17-visuals-chess-sites): the shapes, the easing, where moved things land, and the sites in the world itself.
import { describe, expect, it } from 'vitest';
import { nearestClear, reachBefore, siteDistance, siteWeight, type Site } from '../../src/core/clearings.ts';
import { bankDistance, heightAt, inSite, SITES } from '../../src/core/terrain.ts';
import { PATHS, pathDistance } from '../../src/core/paths.ts';
import COLLIDERS from '../../content/world/colliders.json';

const colliders = COLLIDERS as { x: number; z: number; r?: number }[];

const rect: Site = {
  id: 'r',
  x: 0,
  z: 0,
  shape: 'rect',
  hw: 4,
  hd: 2,
  rotY: 0,
  edge: 3,
  keepOut: 1,
  overhead: 10,
};
const ring: Site = { id: 'g', x: 10, z: 10, shape: 'ring', r: 3, edge: 2, keepOut: 0, overhead: 0 };

describe('site shapes', () => {
  it('measures the distance to a rectangle and a ring, negative inside', () => {
    expect(siteDistance(rect, 0, 0)).toBe(-2);
    expect(siteDistance(rect, 6, 0)).toBeCloseTo(2);
    expect(siteDistance(rect, 0, 5)).toBeCloseTo(3);
    expect(siteDistance(rect, 7, 6)).toBeCloseTo(5);
    expect(siteDistance(ring, 10, 10)).toBe(-3);
    expect(siteDistance(ring, 15, 10)).toBeCloseTo(2);
  });
  it('turns a rectangle by rotY', () => {
    const turned = { ...rect, rotY: Math.PI / 2 };
    expect(siteDistance(turned, 0, 3.5)).toBeLessThan(0);
    expect(siteDistance(turned, 3.5, 0)).toBeGreaterThan(0);
  });
  it('levels fully inside and eases out over the edge', () => {
    expect(siteWeight(rect, 0, 0)).toBe(1);
    expect(siteWeight(rect, 5.5, 0)).toBeCloseTo(0.5);
    expect(siteWeight(rect, 7, 0)).toBe(0);
  });
});

describe('moving things out of a site', () => {
  it('stays where it is when that is fine, else takes the nearest good spot, leading away', () => {
    expect(nearestClear(3, 3, rect, () => true)).toEqual([3, 3]);
    const [x, z] = nearestClear(3, 0, rect, (a, b) => siteDistance(rect, a, b) > 2);
    expect(siteDistance(rect, x, z)).toBeGreaterThan(2);
    expect(x).toBeGreaterThan(3);
    expect(Math.hypot(x - 3, z)).toBeLessThan(3.5);
  });
  it('is the same every time (no randomness)', () => {
    const ok = (a: number, b: number) => siteDistance(ring, a, b) > 1;
    expect(nearestClear(11, 10, ring, ok)).toEqual(nearestClear(11, 10, ring, ok));
  });
  it('stops a root before it reaches a site', () => {
    const t = reachBefore([rect], -10, 0, 1, 0, 20, 0.5);
    expect(t).toBeLessThan(6);
    expect(siteDistance(rect, -10 + t, 0)).toBeGreaterThanOrEqual(0.5);
    expect(reachBefore([rect], -10, 10, 1, 0, 20, 0.5)).toBe(20);
  });
});

describe('the sites in the hollow', () => {
  it('has the Bone Garden and the Heartwood', () => {
    expect(SITES.map((s) => s.id).sort()).toEqual(['bone-garden', 'heartwood']);
  });
  for (const s of SITES)
    it(`${s.id} is level, dry, off the trails and clear of solids`, () => {
      const hs: number[] = [];
      for (let x = s.x - 15; x <= s.x + 15; x += 0.5)
        for (let z = s.z - 15; z <= s.z + 15; z += 0.5)
          if (siteDistance(s, x, z) < 0) {
            hs.push(heightAt(x, z));
            expect(inSite(x, z)).toBe(true);
            expect(bankDistance(x, z)).toBeGreaterThan(0);
            expect(pathDistance(x, z) - PATHS.width / 2).toBeGreaterThan(0);
          }
      expect(hs.length).toBeGreaterThan(50);
      expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(0.15);
      for (const c of colliders) {
        const d = siteDistance(s, c.x, c.z) - (c.r ?? 0);
        // only the Heartwood's own giant may touch its ring (its stem is its back wall)
        if (d < 0) expect(`${s.id} ${c.x},${c.z}`).toBe('heartwood 16.94,128');
      }
    });
});

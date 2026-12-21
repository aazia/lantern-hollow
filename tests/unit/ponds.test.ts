// The glade pond's dish (src/core/ponds.ts, content/world/ponds.json; decisions 2026-12-17-visuals-pond-dish): props'
// spec, which Azia approved, held as numbers.
import { describe, expect, it } from 'vitest';
import { POND_REACH, pondGround, pondPlace, type Pond } from '../../src/core/ponds.ts';
import { heightAt, baseHeightAt, inPond, PONDS } from '../../src/core/terrain.ts';
import COLLIDERS from '../../content/world/colliders.json';
import FUNGI from '../../content/rules/fungi.json';

const P = PONDS.find((p) => p.id === 'glade-pond') as Pond;
const at = (bearing: number, out: number): [number, number] => {
  const c = Math.cos(bearing),
    s = Math.sin(bearing);
  const R = 1 / Math.sqrt((c * c) / (P.a * P.a) + (s * s) / (P.b * P.b));
  return [P.x + c * (R + out), P.z + s * (R + out)];
};
const gapSide = (b: number) =>
  Math.abs(Math.atan2(Math.sin(b - P.gap.angle), Math.cos(b - P.gap.angle))) < 0.75;

describe('the glade pond', () => {
  it('is where props put it, the size of the fungi ellipse, its water at 1.49', () => {
    expect([P.x, P.z, P.a, P.b, P.water]).toEqual([-13.5, 112.5, 3.57, 2.51, 1.49]);
  });
  it('has a smooth dish: 1.04 at the centre, 1.34 at the rim, never above the water inside', () => {
    expect(heightAt(P.x, P.z)).toBeCloseTo(1.04, 5);
    for (let i = 0; i < 64; i++) {
      const b = (i / 64) * Math.PI * 2;
      expect(heightAt(...at(b, -1e-6))).toBeCloseTo(1.34, 3);
      for (const f of [0.25, 0.5, 0.75]) expect(heightAt(...at(b, -f * 2.5))).toBeLessThan(P.water);
    }
  });
  it('keeps its water in: the rim is at least 1.54 a little outside, away from the wading gap', () => {
    for (let i = 0; i < 96; i++) {
      const b = (i / 96) * Math.PI * 2;
      if (gapSide(b)) continue;
      expect(heightAt(...at(b, 0.35)), `bearing ${b.toFixed(2)}`).toBeGreaterThanOrEqual(1.54 - 1e-9);
    }
  });
  it('wades in through the gap at a slope of at most 0.3, and its mouth is above the water', () => {
    let worst = 0;
    for (let out = -2.4; out < POND_REACH; out += 0.02) {
      const [x0, z0] = at(P.gap.angle, out),
        [x1, z1] = at(P.gap.angle, out + 0.02);
      worst = Math.max(worst, Math.abs(heightAt(x1, z1) - heightAt(x0, z0)) / Math.hypot(x1 - x0, z1 - z0));
    }
    expect(worst).toBeLessThanOrEqual(0.3);
    expect(heightAt(...at(P.gap.angle, POND_REACH))).toBeGreaterThan(P.water);
  });
  it('changes nothing more than 1 m outside the rim', () => {
    for (let i = 0; i < 96; i++) {
      const [x, z] = at((i / 96) * Math.PI * 2, POND_REACH + 0.01);
      expect(heightAt(x, z)).toBe(baseHeightAt(x, z));
      expect(pondGround(P, x, z, 7)).toBe(7);
    }
  });
  it('has no solid in it or on its rim, and no fungi spot', () => {
    for (const c of COLLIDERS as { x: number; z: number; r?: number }[])
      expect(pondPlace(P, c.x, c.z).out - (c.r ?? 0), `${c.x},${c.z}`).toBeGreaterThan(0.3);
    for (const s of FUNGI.spots as { id: string; at?: { x: number; z: number } }[])
      if (s.at) expect(inPond(s.at.x, s.at.z), s.id).toBe(false);
  });
});

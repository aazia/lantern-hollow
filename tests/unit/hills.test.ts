// Hills and dells (content/world/terrain.json, src/core/terrain.ts lift): flat at every place, untouched near the
// water and at the bridges' deck ends, walkable slopes, and the generated core data in step with the content.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import TERRAIN from '../../content/world/terrain.json' with { type: 'json' };
import PLACES from '../../content/world/places.json' with { type: 'json' };
import { PATHS } from '../../src/core/paths.ts';
import { bankDistance, heightAt, lift, riverW, riverX } from '../../src/core/terrain.ts';

const Schema = z
  .object({
    about: z.string(),
    bank: z.object({ from: z.number().min(0), to: z.number().positive() }),
    places: z.object({ inner: z.number().positive(), outer: z.number().positive() }),
    hills: z.array(
      z.object({ x: z.number(), z: z.number(), r: z.number().min(4).max(20), h: z.number().min(-3).max(6) }),
    ),
  })
  .strict();

/** heightAt without the hills: what it was before them. */
const before = (x: number, zz: number): number => heightAt(x, zz) - lift(x, zz, bankDistance(x, zz));

describe('hills and dells', () => {
  it('terrain.json is valid', () => {
    const t = Schema.parse(TERRAIN);
    expect(t.bank.to).toBeGreaterThan(t.bank.from);
    expect(t.places.outer).toBeGreaterThan(t.places.inner);
  });
  it('is what core reads (tools/world/terrain.mjs has been run)', () => {
    expect(() =>
      execFileSync('node', ['tools/world/terrain.mjs', '--check'], { stdio: 'pipe' }),
    ).not.toThrow();
  });
  it('leaves every place exactly as it was (within its flat circle)', () => {
    for (const p of (PLACES.places as { id: string; x: number; z: number; flat?: boolean }[]).filter(
      (p) => p.id !== 'river' && p.flat !== false,
    ))
      for (const [dx, dz] of [
        [0, 0],
        [3, 0],
        [0, -3],
        [-4, 2],
      ] as const)
        expect(Math.abs(heightAt(p.x + dx, p.z + dz) - before(p.x + dx, p.z + dz)), p.id).toBeLessThan(1e-9);
  });
  it('leaves the bridges deck ends and the riverbank as they were', () => {
    for (const b of PATHS.bridges)
      for (const [x, zz] of [b.a, b.b]) expect(lift(x, zz, bankDistance(x, zz)), b.id).toBe(0);
    for (let zz = -140; zz <= 140; zz += 2.5)
      for (const s of [-1, 1]) {
        const x = riverX(zz) + s * (riverW(zz) + TERRAIN.bank.from);
        expect(Math.abs(lift(x, zz, bankDistance(x, zz)))).toBeLessThan(1e-9);
      }
  });
  it('keeps slopes walkable: the hills add at most about 0.55 of slope', () => {
    let worst = 0;
    const e = 0.25;
    for (let zz = -60; zz <= 150; zz += 0.75)
      for (let x = riverX(zz) - 38; x <= riverX(zz) + 38; x += 0.75) {
        const g =
          Math.hypot(
            lift(x + e, zz, bankDistance(x + e, zz)) - lift(x - e, zz, bankDistance(x - e, zz)),
            lift(x, zz + e, bankDistance(x, zz + e)) - lift(x, zz - e, bankDistance(x, zz - e)),
          ) /
          (2 * e);
        worst = Math.max(worst, g);
      }
    expect(worst).toBeLessThan(0.55);
  });
  it('actually raises and lowers the land', () => {
    const hs = TERRAIN.hills;
    const up = hs.filter((k) => k.h > 0).map((k) => lift(k.x, k.z, bankDistance(k.x, k.z)));
    expect(Math.max(...up)).toBeGreaterThan(2.5);
    const down = hs.filter((k) => k.h < 0).map((k) => lift(k.x, k.z, bankDistance(k.x, k.z)));
    expect(Math.min(...down)).toBeLessThan(-0.8);
  });
});

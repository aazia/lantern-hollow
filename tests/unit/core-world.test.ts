// Architecture step 2: the ground as pure data and functions (src/core/), shared with the server.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import COLLIDERS from '../../content/world/colliders.json';
import {
  type Collider,
  blocked,
  collidersNear,
  fromCircles,
  isOpen,
  nearestOpen,
  outOfBand,
  pushOut,
  slide,
} from '../../src/core/collide.ts';
import {
  CORRIDOR,
  WATER_Y,
  Z_MAX,
  clamp,
  heightAt,
  inClearing,
  isWater,
  riverW,
  riverX,
} from '../../src/core/terrain.ts';

const all = COLLIDERS as Collider[];

describe('src/core stays pure (importable from Workers)', () => {
  it('imports nothing from three, the DOM or the rest of the client, and never Math.random', () => {
    // every file, folders included (src/core/chess/)
    for (const f of readdirSync('src/core', { recursive: true, encoding: 'utf8' })) {
      if (statSync(`src/core/${f}`).isDirectory()) continue;
      const src = readFileSync(`src/core/${f}`, 'utf8');
      expect(src, f).not.toMatch(/from ['"]three['"]|\bdocument\.|\bwindow\.|Math\.random/);
      // only its own folder's TypeScript; the one vendored library (chess.js 1.4.0, docs/design/chess.md) by name
      for (const m of src.matchAll(/from ['"]([^'"]+)['"]/g))
        expect(m[1], f).toMatch(f.startsWith('chess/') ? /^\.\/([\w-]+\.ts|chess\.js)$/ : /^\.\/[\w-]+\.ts$/);
    }
  });
});

describe('the ground', () => {
  it('the river is water and the far bank is not', () => {
    for (const z of [-100, 0, 60, 118]) {
      expect(isWater(riverX(z), z)).toBe(true);
      expect(heightAt(riverX(z), z)).toBeLessThan(WATER_Y);
      expect(isWater(riverX(z) + riverW(z) + 8, z)).toBe(false);
    }
  });
  it('the arrival bank is a clearing', () => {
    expect(inClearing(riverX(118) - (riverW(118) + 3), 118)).toBe(true);
    expect(inClearing(riverX(-60) + 20, -60)).toBe(false);
  });
});

describe('colliders', () => {
  it('content/world/colliders.json is all circles, finite', () => {
    expect(all.length).toBeGreaterThan(100);
    for (const c of all) {
      expect(c.kind).toBe('circle');
      if (c.kind === 'circle') for (const v of [c.x, c.z, c.r]) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it("pushOut is the game's old collision, exactly", () => {
    // the client's collide() before step 2, verbatim (src/player/player.ts)
    const old = (o: { x: number; z: number }, r: number, cs: [number, number, number][]): void => {
      for (const c of cs) {
        const dx = o.x - c[0],
          dz = o.z - c[1],
          rr = c[2] + r,
          d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          o.x = c[0] + (dx / d) * rr;
          o.z = c[1] + (dz / d) * rr;
        }
      }
      const c = riverX(o.z);
      o.x = clamp(o.x, c - 38, c + 38);
      o.z = clamp(o.z, -Z_MAX, Z_MAX);
    };
    const tuples: [number, number, number][] = all.map((c) =>
      c.kind === 'circle' ? [c.x, c.z, c.r] : [0, 0, 0],
    );
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5000; i++) {
      const z = rnd() * 320 - 160,
        x = riverX(z) + rnd() * 90 - 45;
      const a = { x, z },
        b = { x, z };
      old(a, 0.3, tuples);
      pushOut(b, 0.3, all);
      // at the world's edge the old way could leave you outside a stem's way out (outOfCircle now keeps you in)
      if (Math.abs(x - riverX(z)) > 30) continue;
      // where the old way left you inside something (backend1), it was wrong: only those may differ
      const wrong = all.some(
        (c) => c.kind === 'circle' && Math.hypot(a.x - c.x, a.z - c.z) < c.r + 0.3 - 1e-6,
      );
      if (!wrong) expect(b).toEqual(a); // bit for bit
    }
  });

  const tree: Collider[] = [{ kind: 'circle', x: 0, z: 0, r: 1 }];
  it('slide pushes you out of a tree; blocked sees it in the way', () => {
    const s = slide({ x: -3, z: 0 }, { x: -0.5, z: 0 }, 0.3, tree);
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(1.3, 6);
    expect(blocked({ x: -3, z: 0 }, { x: 3, z: 0 }, 0.3, tree)).toBe(true);
    expect(blocked({ x: -3, z: 2 }, { x: 3, z: 2 }, 0.3, tree)).toBe(false);
    expect(blocked({ x: riverX(0), z: 0 }, { x: riverX(0) + CORRIDOR + 1, z: 0 }, 0.3, [])).toBe(true); // off the world
  });
  it('collidersNear and isOpen', () => {
    expect(collidersNear(2.5, 0, 1, tree)).toHaveLength(0);
    expect(collidersNear(1.5, 0, 1, tree)).toHaveLength(1);
    expect(isOpen(2.5, 0, 1, tree)).toBe(true);
    expect(isOpen(1.5, 0, 1, tree)).toBe(false);
  });
  it('nearestOpen finds the closest spot that fits, with your own test, or null', () => {
    const p = nearestOpen(0, 0, 2.2, tree);
    expect(p).not.toBeNull();
    expect(Math.hypot(p!.x, p!.z)).toBeGreaterThanOrEqual(3.2 - 1e-9);
    expect(Math.hypot(p!.x, p!.z)).toBeLessThan(3.8);
    const east = nearestOpen(0, 0, 2.2, tree, (x) => x > 0);
    expect(east!.x).toBeGreaterThan(0);
    expect(nearestOpen(0, 0, 2.2, tree, () => false)).toBeNull();
  });
  it('a box pushes you out through its nearest side, turned or not', () => {
    const box: Collider[] = [{ kind: 'box', x: 0, z: 0, hw: 2, hd: 1, rotY: 0 }];
    const o = { x: 0.5, z: 0.8 };
    pushOut(o, 0.3, box);
    expect(o.x).toBeCloseTo(0.5, 9);
    expect(o.z).toBeCloseTo(1.3, 9);
    const turned: Collider[] = [{ kind: 'box', x: 0, z: 0, hw: 2, hd: 1, rotY: Math.PI / 2 }];
    const t = { x: 0.8, z: 0.5 };
    pushOut(t, 0.3, turned);
    expect(t.x).toBeCloseTo(1.3, 9);
    expect(t.z).toBeCloseTo(0.5, 9);
    expect(blocked({ x: -5, z: 0 }, { x: 5, z: 0 }, 0.3, box)).toBe(true);
  });
  it('exactly on a centre you are still pushed out (toward the river), circle or box', () => {
    for (const at of [
      { x: 3, z: 4 },
      { x: 3 + 1e-5, z: 4 },
    ]) {
      const o = { ...at };
      pushOut(o, 0.3, [{ kind: 'circle', x: 3, z: 4, r: 1 }]);
      expect(Math.hypot(o.x - 3, o.z - 4)).toBeCloseTo(1.3, 6);
    }
    const b = { x: 0, z: 0 };
    pushOut(b, 0.3, [{ kind: 'box', x: 0, z: 0, hw: 1, hd: 2, rotY: 0 }]);
    expect(b.x).toBeCloseTo(1.3, 9);
    expect(b.z).toBeCloseTo(0, 9);
  });
});

describe('nobody is left inside a world collider (backend1: corridor edges and clusters)', () => {
  const world = all;
  const inside = (o: { x: number; z: number }) =>
    world.filter(
      (c) => c.kind === 'circle' && c.y0 === undefined && Math.hypot(o.x - c.x, o.z - c.z) < c.r + 0.3 - 1e-4,
    );
  it('from the centre of every plain circle, and from points around it', () => {
    const bad: string[] = [];
    for (const c of world) {
      if (c.kind !== 'circle' || c.y0 !== undefined) continue;
      for (const [fx, fz] of [
        [0, 0],
        [0.5, 0],
        [-0.5, 0.2],
        [0, -0.7],
      ] as const) {
        const o = { x: c.x + fx * c.r, z: c.z + fz * c.r };
        pushOut(o, 0.3, world);
        if (inside(o).length) bad.push(`${c.x},${c.z} r${c.r} +${fx},${fz}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('height bands (a bridge rail stops you on the deck, not in the river under it)', () => {
  const rail: Collider[] = [{ kind: 'circle', x: 0, z: 0, r: 0.5, y0: 1.2, y1: 3.5 }];
  it('a body inside the band is pushed out; above or below it passes; a body with no height is always pushed', () => {
    const on = { x: 0.2, z: 0, y: 1.5 };
    pushOut(on, 0.3, rail);
    expect(on.x).toBeCloseTo(0.8);
    for (const y of [0.2, 4]) {
      const by = { x: 0.2, z: 0, y };
      pushOut(by, 0.3, rail);
      expect(by.x).toBe(0.2);
    }
    const flat = { x: 0.2, z: 0 };
    pushOut(flat, 0.3, rail);
    expect(flat.x).toBeCloseTo(0.8);
  });
  it('fromCircles keeps a band when one is given, and makes plain circles as before', () => {
    expect(fromCircles([[1, 2, 3]])).toEqual([{ kind: 'circle', x: 1, z: 2, r: 3 }]);
    expect(fromCircles([[1, 2, 3, 0.5, 2]])).toEqual([{ kind: 'circle', x: 1, z: 2, r: 3, y0: 0.5, y1: 2 }]);
  });
  it('outOfBand: open-ended bands, and no band at all', () => {
    expect(outOfBand({}, 5)).toBe(false);
    expect(outOfBand({ y0: 1 }, 0.5)).toBe(true);
    expect(outOfBand({ y1: 1 }, 0.5)).toBe(false);
    expect(outOfBand({ y0: 1, y1: 2 }, undefined)).toBe(false);
  });
});

describe('arriving', () => {
  it("ARRIVAL (shared/places.ts, where the server places new settlers) is the world's arrival bank, to a millimetre", async () => {
    const { ARRIVAL } = await import('../../shared/places.ts');
    // the bank the world keeps clear for you (src/world/terrain.ts SX/SZ: 3 m from the water at z 118)
    expect(Math.abs(ARRIVAL.x - (riverX(118) - (riverW(118) + 3)))).toBeLessThan(1e-3);
    expect(ARRIVAL.z).toBe(118);
    expect(inClearing(ARRIVAL.x, ARRIVAL.z)).toBe(true);
    expect(isWater(ARRIVAL.x, ARRIVAL.z)).toBe(false);
  });
});

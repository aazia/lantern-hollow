// NPC routes around the world's colliders (src/sim/paths.ts): every spot on open ground, every leg clear of trees and
// big mushrooms, deterministic, and routinePose walks the waypoints at the same pace.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { planRoutes, NPC_RADIUS } from '../../src/sim/paths.ts';
import { routinePose } from '../../src/sim/routine.ts';
import { COLLIDERS } from '../../shared/colliders.ts';
import { blocked, isOpen, type Collider } from '../../src/core/collide.ts';

const CAST = 'content/cast/';
const casts = readdirSync(CAST)
  .filter((f) => /^[a-z]+\.json$/.test(f))
  .map((f) => ({
    id: f.replace('.json', ''),
    spots: (JSON.parse(readFileSync(CAST + f, 'utf8')) as { spots?: { x: number; z: number }[] }).spots ?? [],
  }))
  .filter((c) => c.spots.length > 1);

describe('NPC routes on the real map', () => {
  it.each(casts.map((c) => [c.id, c.spots] as const))(
    '%s: spots on open ground, every leg clear',
    (_id, spots) => {
      const r = planRoutes(spots, COLLIDERS);
      for (const s of r.spots) expect(isOpen(s.x, s.z, NPC_RADIUS, COLLIDERS)).toBe(true);
      r.spots.forEach((a, i) => {
        const pts = [a, ...(r.legs[i] ?? []), r.spots[(i + 1) % r.spots.length]];
        for (let k = 0; k < pts.length - 1; k++)
          // a little slack for the rounding to centimetres
          expect(
            blocked(pts[k]!, pts[k + 1]!, NPC_RADIUS - 0.05, COLLIDERS),
            `${_id} leg ${i} part ${k}`,
          ).toBe(false);
      });
      expect(planRoutes(spots, COLLIDERS)).toEqual(r); // the same every time: the game and the server agree
    },
  );

  it('goes around a tree in the way, and walks the waypoints at the same pace', () => {
    const tree: Collider[] = [{ kind: 'circle', x: 0, z: 10, r: 3 }];
    const spots = [
      { x: 0, z: 0 },
      { x: 0, z: 20 },
    ];
    const r = planRoutes(spots, tree);
    expect(r.legs[0]!.length).toBeGreaterThan(0);
    for (let ms = 0; ms <= 60_000; ms += 1000) {
      const p = routinePose(r.spots, ms, r.legs);
      expect(Math.hypot(p.x, p.z - 10)).toBeGreaterThanOrEqual(3 + NPC_RADIUS - 0.1);
    }
    const end = routinePose(r.spots, 60_000, r.legs),
      start = routinePose(r.spots, 0, r.legs);
    expect([end.x, end.z, start.x, start.z].map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 20, 0, 0]);
    // without legs it walks straight, as before
    expect(routinePose(spots, 30_000).x).toBe(0);
  });
});

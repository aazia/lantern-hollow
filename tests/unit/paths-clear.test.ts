// Azia (playtest 2026-12-17): "there should be nothing obstructing the paths." No collider may stand on a path's
// walk (its width plus the collider's radius), except where a path ends at a place: the fire, a stall, a tent or a
// board is the thing the path leads to. Bridge rails (height-banded colliders) are the bridge's own sides.
import { describe, expect, it } from 'vitest';
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };
import PLACES from '../../content/world/places.json' with { type: 'json' };
import { PATHS, pathDistance } from '../../src/core/paths.ts';

type C = { kind?: string; x: number; z: number; r: number; y0?: number };
const places = (PLACES as { places: { x: number; z: number }[] }).places;
/** Path ends that arrive at a place (within 2 m of one, as paths.test.ts has it). */
const ends = PATHS.paths
  .flatMap((p) => [p.points[0]!, p.points[p.points.length - 1]!])
  .filter(([x, z]) => places.some((q) => Math.hypot(q.x - x, q.z - z) < 2));
/** How far round a place's path end its own things may stand. */
const PLACE_R = 4;

export function onPaths(cols: readonly C[]): (C & { into: number })[] {
  return cols
    .filter((c) => (c.kind ?? 'circle') === 'circle' && c.y0 === undefined)
    .filter((c) => !ends.some(([x, z]) => Math.hypot(c.x - x, c.z - z) < PLACE_R))
    .map((c) => ({ ...c, into: PATHS.width / 2 + c.r - pathDistance(c.x, c.z) }))
    .filter((c) => c.into > 0)
    .sort((a, b) => b.into - a.into);
}

describe('paths are clear', () => {
  it('no collider stands on a path, except the things a path ends at', () => {
    const on = onPaths(COLLIDERS as C[]).map(
      (c) => `(${c.x.toFixed(2)}, ${c.z.toFixed(2)}) r ${c.r} in ${c.into.toFixed(2)}`,
    );
    expect(on).toEqual([]);
  });
});

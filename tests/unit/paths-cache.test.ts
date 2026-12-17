// The leg cache (src/sim/paths.ts LegCache): routes re-planned with it are exactly the routes planned from scratch,
// over many tents going up and coming down, including tents at a leg's ends, tents overlapping, and solid boxes.
import { describe, expect, it } from 'vitest';
import TENTS_JSON from '../../content/rules/tents.json' with { type: 'json' };
import { COLLIDERS } from '../../shared/colliders.ts';
import type { Collider, XZ } from '../../src/core/collide.ts';
import { tentColliders, type StandingTent } from '../../src/core/tents.ts';
import { ALL_CAST } from '../../src/sim/cast.ts';
import { type LegCache, newLegCache, NPC_RADIUS, planRoutes, type Routes } from '../../src/sim/paths.ts';
import { createRng } from '../../src/sim/rng.ts';
import { TentsFile } from '../../src/sim/tents.ts';

const RULES = TentsFile.parse(TENTS_JSON);
const SHAPES = Object.keys(RULES.shapes);

/** Plan with the cache, counting the legs it kept rather than searched again. */
function planCounting(
  spots: readonly XZ[],
  solid: readonly Collider[],
  cache: LegCache,
): { routes: Routes; kept: number } {
  const before = new Set(cache.legs.values());
  const routes = planRoutes(spots, solid, NPC_RADIUS, cache);
  return { routes, kept: [...cache.legs.values()].filter((l) => before.has(l)).length };
}

describe('the leg cache', { timeout: 120_000 }, () => {
  for (const id of ['hank', 'bernardo', 'lune']) {
    it(`${id}: incremental equals full over 25 random pitches and strikes`, () => {
      const npc = ALL_CAST.find((n) => n.id === id)!;
      const spots = npc.cast.spots;
      const rng = createRng(`legs-${id}`);
      const cache = newLegCache();
      let kept = 0;
      const tents: StandingTent[] = [];
      const boxes: Collider[] = [];
      const first = planRoutes(spots, COLLIDERS);
      expect(planRoutes(spots, COLLIDERS, NPC_RADIUS, cache)).toEqual(first);
      // Points worth crowding: the spots (leg ends) and the waypoints round them.
      const hot = [...first.spots, ...first.legs.flat()];
      for (let step = 0; step < 25; step++) {
        const roll = rng.next();
        if (roll < 0.2 && tents.length)
          tents.splice(rng.int(tents.length), 1); // one comes down
        else if (roll < 0.3) {
          const p = hot[rng.int(hot.length)]!;
          boxes.push({
            kind: 'box',
            x: p.x + rng.next() * 2 - 1,
            z: p.z + rng.next() * 2 - 1,
            hw: 0.8,
            hd: 0.5,
            rotY: rng.next() * 3,
          });
        } else {
          // At a leg end or waypoint (overlapping another tent now and then), or anywhere in a wide field.
          const p =
            roll < 0.75 ? hot[rng.int(hot.length)]! : (tents[rng.int(Math.max(1, tents.length))] ?? hot[0]!);
          const far = rng.next() < 0.3 ? 60 : 3;
          tents.push({
            x: p.x + (rng.next() * 2 - 1) * far,
            z: p.z + (rng.next() * 2 - 1) * far,
            shape: SHAPES[rng.int(SHAPES.length)]!,
          });
        }
        const solid = [...COLLIDERS, ...tentColliders(tents, RULES.shapes), ...boxes];
        const got = planCounting(spots, solid, cache);
        kept += got.kept;
        expect(got.routes, `step ${step}`).toEqual(planRoutes(spots, solid));
        expect(cache.legs.size).toBeLessThanOrEqual(spots.length); // only the current legs are kept
      }
      if (cache.legs.size) expect(kept).toBeGreaterThan(0); // and it does keep legs
    });
  }

  it('Augie: the same world keeps every leg; a tent by the fire keeps his long legs from the grove', () => {
    const spots = ALL_CAST.find((n) => n.id === 'augie')!.cast.spots;
    const cache = newLegCache();
    planRoutes(spots, COLLIDERS, NPC_RADIUS, cache);
    const all = cache.legs.size;
    expect(planCounting(spots, COLLIDERS, cache).kept).toBe(all);
    const solid = [...COLLIDERS, ...tentColliders([{ x: -14, z: 99, shape: SHAPES[0]! }], RULES.shapes)];
    const got = planCounting(spots, solid, cache);
    expect(got.routes).toEqual(planRoutes(spots, solid));
    expect(got.kept).toBeGreaterThan(0);
  });
});

// NPC routes stay on open ground (npcs.md §5.5): every route spot in content/cast/*.json, and every point on the legs
// the routine walks between them (the server's planRoutes, src/sim/paths.ts: round trees, through no gap narrower
// than a body), must be somewhere a settler can stand, or the NPC walks
// through trees and nobody can get within talking range (3 m in the game, 4 m on the server). Checked with the game's
// own collision: stand there for a frame and see whether you get pushed out.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { openGame } from './helpers.mjs';
import { COLLIDERS } from '../../shared/colliders.ts';
import { planRoutes } from '../../src/sim/paths.ts';

const CAST = new URL('../../content/cast/', import.meta.url);
const routes = readdirSync(CAST)
  .filter((f) => /^[a-z]+\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(new URL(f, CAST), 'utf8')))
  .filter((c) => Array.isArray(c.spots) && c.spots.length > 0)
  .map((c) => {
    const spots = c.spots.map((s) => ({ name: s.name, x: s.x, z: s.z }));
    return { id: c.id, spots, legs: planRoutes(spots, COLLIDERS).legs };
  });

/** The game pushes you out of solid things to the nearest open ground, so how far you're pushed from a point is how
 * far the nearest place to stand is. Beyond this, no settler can stand within the game's 3 m talking range of an NPC
 * there (a small push, like standing on a market stall, is fine: you talk from beside it). */
const REACH_M = 2;
/** How finely each leg is checked. */
const STEP_M = 0.5;

/** Problems known today, being fixed in content (characters): remove each line as its fix lands. */
const KNOWN = new Set<string>([
  // Hank's legs to and from his motorhome cross an unseen solid round (29.6, 78.4), there on main too (a settler set
  // down there is pushed 2.1 m), that planRoutes doesn't know. The goblin houses' colliders used to bend the leg
  // round it; with the houses gone (visuals' caves) it runs straight. Characters/PM to fix the spot or the solid.
  'hank: the goblin plaza → his old motorhome',
  'hank: his old motorhome → his camp at the forest edge',
]);

test('every NPC route spot and leg is on open ground', async ({ page }) => {
  test.setTimeout(180_000);
  const { step } = await openGame(page);
  await step(1);
  const problems = await page.evaluate(
    ({ routes, REACH_M, STEP_M }) => {
      const pushed = (x, z) => {
        __h.set(x, z, 0, 0);
        __h.step(1 / 60, false);
        return Math.hypot(__h.P.x - x, __h.P.z - z);
      };
      const out = [];
      for (const r of routes) {
        r.spots.forEach((a, i) => {
          const p = pushed(a.x, a.z);
          if (p > REACH_M) out.push({ key: `${r.id}: ${a.name}`, pushed: +p.toFixed(1) });
          if (r.spots.length < 2) return;
          const b = r.spots[(i + 1) % r.spots.length];
          const pts = [a, ...(r.legs[i] ?? []), b];
          let worst = 0,
            at = null;
          for (let j = 0; j + 1 < pts.length; j++) {
            const p = pts[j],
              q2 = pts[j + 1];
            const n = Math.max(1, Math.ceil(Math.hypot(q2.x - p.x, q2.z - p.z) / STEP_M));
            for (let k = 1; k <= n; k++) {
              const x = p.x + ((q2.x - p.x) * k) / n,
                z = p.z + ((q2.z - p.z) * k) / n;
              const q = pushed(x, z);
              if (q > worst) [worst, at] = [q, [+x.toFixed(1), +z.toFixed(1)]];
            }
          }
          if (worst > REACH_M) out.push({ key: `${r.id}: ${a.name} → ${b.name}`, pushed: +worst.toFixed(1), at });
        });
      }
      return out;
    },
    { routes, REACH_M, STEP_M },
  );
  const fresh = problems.filter((p) => !KNOWN.has(p.key));
  const fixed = [...KNOWN].filter((k) => !problems.some((p) => p.key === k));
  expect(fresh, 'new route problems (a spot or leg inside something solid)').toEqual([]);
  expect(fixed, 'fixed: take these out of KNOWN').toEqual([]);
});

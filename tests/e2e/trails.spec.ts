// The trails stay walkable (decisions/2026-12-16-visuals-trail-fix.md): a settler can
// stand on every point of every trail (content/world/paths.json, as the ground draws it) without being pushed by
// anything solid, under the game's own collision, where a gap narrower than a body is a wall (src/core/collide.ts).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';
import { PATHS, curve } from '../../src/core/paths.ts';

/** How far a settler may be nudged standing on a trail (rasterised noise in the push, nothing solid). */
const NUDGE_M = 0.05;
/** Five giants' stems still stand on a trail: they step off in the giant-heights change (#326, part b of the trail
 * fix, decisions/2026-12-16-visuals-trail-fix.md). Until then a point within KNOWN_R of one is expected. */
const KNOWN: [number, number][] = [
  [12.4, 84.8],
  [10.3, 44.0],
  [4.6, 15.0],
  [24.1, 0.0],
  [34.1, 34.1],
];
const KNOWN_R = 3.2;
const trails = PATHS.paths.map((p) => ({ id: p.id, pts: curve(p.points) }));

test('every point of every trail is open ground', async ({ page }) => {
  test.setTimeout(180_000);
  const { step, errors } = await openGame(page);
  await step(1);
  const problems = await page.evaluate(
    ({ trails, NUDGE_M }) => {
      const out: { trail: string; at: number[]; pushed: number }[] = [];
      trails.forEach(({ id, pts }) => {
        for (let j = 0; j + 1 < pts.length; j++) {
          const [ax, az] = pts[j] as number[],
            [bx, bz] = pts[j + 1] as number[];
          const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
          for (let k = 0; k < n; k++) {
            const x = ax + ((bx - ax) * k) / n,
              z = az + ((bz - az) * k) / n;
            __h.set(x, z, 0, 0);
            __h.step(1 / 60, false);
            const p = Math.hypot(__h.P.x - x, __h.P.z - z);
            if (p > NUDGE_M) out.push({ trail: id, at: [+x.toFixed(2), +z.toFixed(2)], pushed: +p.toFixed(2) });
          }
        }
      });
      return out;
    },
    { trails, NUDGE_M },
  );
  const left = problems.filter(({ at: [x, z] }) => !KNOWN.some(([kx, kz]) => Math.hypot(x - kx, z - kz) < KNOWN_R));
  expect(left, 'trail points inside something solid, or in a gap narrower than a body').toEqual([]);
  expect(errors).toEqual([]);
});

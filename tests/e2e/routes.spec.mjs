// NPC routes stay on open ground (npcs.md §5.5): every route spot in content/cast/*.json, and every point on the legs
// the routine walks between them (src/sim/routine.ts), must be somewhere a settler can stand, or the NPC walks
// through trees and nobody can get within talking range (3 m in the game, 4 m on the server). Checked with the game's
// own collision: stand there for a frame and see whether you get pushed out.
import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const CAST = new URL('../../content/cast/', import.meta.url);
const routes = readdirSync(CAST)
  .filter((f) => /^[a-z]+\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(new URL(f, CAST), 'utf8')))
  .filter((c) => Array.isArray(c.spots) && c.spots.length > 0)
  .map((c) => ({ id: c.id, spots: c.spots.map((s) => ({ name: s.name, x: s.x, z: s.z })) }));

/** The game pushes you out of solid things to the nearest open ground, so how far you're pushed from a point is how
 * far the nearest place to stand is. Beyond this, no settler can stand within the game's 3 m talking range of an NPC
 * there (a small push, like standing on a market stall, is fine: you talk from beside it). */
const REACH_M = 2;
/** How finely each leg is checked. */
const STEP_M = 0.5;

/** Problems known today, being fixed in content (characters): remove each line as its fix lands. */
const KNOWN = new Set([
  "augie: his pinhole tent", // 6.2 m
  "augie: his pinhole tent → the river at golden hour", // 6 m
  "augie: the river at golden hour → the light at five", // 2.4 m
  "augie: a scouting spot upriver → the goblin plaza, casting", // 2.1 m
  "augie: the market stalls → his pinhole tent", // 5.5 m
  "bagel: the goblin plaza → the far bank, on his inspection walk", // 3.8 m
  "bagel: the far bank, on his inspection walk", // 3.2 m
  "bagel: the far bank, on his inspection walk → Palm Court", // 2.8 m
  "bernardo: the river path → the river bank", // 2.3 m
  "hank: his camp at the forest edge", // 5.7 m
  "hank: his camp at the forest edge → the trap line", // 10.5 m
  "hank: the trap line", // 8 m
  "hank: the trap line → the spring nobody knows about", // 8.1 m
  "hank: the spring nobody knows about", // 6.4 m
  "hank: the spring nobody knows about → the river bank", // 7.3 m
  "hank: the goblin plaza → his old motorhome", // 3.3 m
  "hank: his old motorhome", // 2.9 m
  "hank: his old motorhome → his camp at the forest edge", // 5.2 m
  "lune: the edge of the map, where she writes songs → the swimming spot", // 2.9 m
  "lune: the swimming spot", // 2.2 m
  "lune: the swimming spot → the cooking fire by the market", // 2.1 m
  "lune: the market stalls → the night path", // 2 m
  "lune: the night path", // 2.3 m
  "lune: the night path → the goblin plaza", // 6.5 m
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
          const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP_M));
          let worst = 0,
            at = null;
          for (let k = 1; k < n; k++) {
            const x = a.x + ((b.x - a.x) * k) / n,
              z = a.z + ((b.z - a.z) * k) / n;
            const q = pushed(x, z);
            if (q > worst) [worst, at] = [q, [+x.toFixed(1), +z.toFixed(1)]];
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

// Safety net for the architecture refactor (step 1a): the world as built must not change when its code moves. The game
// hashes, in the page, its colliders, the ground height on a 2 m grid, the places, and every placed instance and mesh
// on land (src/debug/layout.ts). Everything placed comes from one seeded random stream, so the order of draws is
// behaviour (§19.5) and is covered too. The reef is built on the first dive from the same stream, after whatever the
// game drew while running, so it is not fixed and is not checked here. Regenerate on purpose only: see golden/README.md.
import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const GOLDEN = new URL('./golden/layout.json', import.meta.url);

for (const q of ['', '&q=low'])
test(`the world is built exactly as recorded${q ? ' (low quality draws less, but builds the same)' : ''}`, async ({ page }) => {
  const { errors } = await openGame(page, q);
  const print = await page.evaluate(() => {
    const p = __h.layout();
    return { colliders: p.colliders, heights: p.heights, places: p.places, land: p.land };
  });
  if (!q && (process.env.UPDATE_GOLDEN || !existsSync(GOLDEN))) writeFileSync(GOLDEN, JSON.stringify(print, null, 2) + '\n');
  expect(print).toEqual(JSON.parse(readFileSync(GOLDEN, 'utf8')));
  expect(errors).toEqual([]);
});

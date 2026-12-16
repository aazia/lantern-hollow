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

test("content/world/colliders.json is exactly the game's colliders (the server's copy of the ground)", async ({ page }) => {
  const { errors } = await openGame(page);
  const round = (list) =>
    list.map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v])));
  const game = round(await page.evaluate(() => __h.colliders()));
  const file = JSON.parse(readFileSync('content/world/colliders.json', 'utf8'));
  // if this fails after a world change: node tools/world/colliders.mjs, and say why in the PR
  expect(game).toEqual(file);
  expect(errors).toEqual([]);
});

// The reef is built on your first dive, from its own seeded stream: the same whenever you dive (decision
// 2026-12-17-client-reef-seed). Before, it drew from the world's running stream and differed every session.
const REEF_GOLDEN = new URL('./golden/reef.json', import.meta.url);
for (const [what, before] of [
  ['straight away', 0],
  ['after a while of playing', 600],
])
  test(`the reef is built the same when you dive ${what}`, async ({ page }) => {
    const { errors, step } = await openGame(page);
    if (before) {
      await page.keyboard.down('ArrowUp');
      await step(before);
      await page.keyboard.up('ArrowUp');
    }
    // as built, before any frame: the fish swim from then on, so later frames show time, not layout
    const reef = await page.evaluate(() => {
      __h.dive();
      return __h.layout().reef;
    });
    expect(reef).not.toBeNull();
    if (!before && (process.env.UPDATE_GOLDEN || !existsSync(REEF_GOLDEN)))
      writeFileSync(REEF_GOLDEN, JSON.stringify(reef, null, 2) + '\n');
    expect(reef).toEqual(JSON.parse(readFileSync(REEF_GOLDEN, 'utf8')));
    expect(errors).toEqual([]);
  });

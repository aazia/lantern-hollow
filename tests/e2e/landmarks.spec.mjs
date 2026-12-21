// Astra's Batch 3 landmarks in the world (src/world/landmarks.ts): the well, Bernardo's stall, the dance hearth, the
// communing orb's stand, the cooking fire, the Braid and the Upper Years' four bottle homes (each with its glowing liquid) load, each part with three levels and one shown at a time; the pieces
// they replace are hidden; ?props=old keeps the procedural glade with the same solids.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const HOMES = ['orb-keeper', 'planter', 'bringer', 'eldest'];
const IDS = ['wishing-well', 'market-stall-bernardo', 'cooking-fire', 'the-braid', 'dance-hearth', 'communing-orb', ...HOMES.map((h) => `home-${h}`)];
const landmarks = (page) =>
  page.evaluate(() =>
    __h.scene.children
      .filter((o) => o.name.startsWith('landmark:'))
      .map((o) => {
        const lods = [];
        o.traverse((c) => c.isLOD && lods.push({ name: c.name, levels: c.levels.length, shown: c.levels.filter((l) => l.object.visible).length }));
        return { id: o.name.slice(9), lods };
      }),
  );

test('the landmarks stand in the world, three levels each, one shown at a time', async ({ page }) => {
  const { errors, draw } = await openGame(page);
  await page.waitForFunction(() => __h.scene.children.filter((o) => o.name.startsWith('landmark:')).length === 10, null, {
    timeout: 60000,
  });
  // stand by the cooking fire so the glade's landmarks are near
  await page.evaluate(() => __h.set(-12, 99, 0, 0));
  await draw(2);
  const all = await landmarks(page);
  expect(all.map((l) => l.id).sort()).toEqual([...IDS].sort());
  for (const l of all) {
    expect(l.lods.length, l.id).toBeGreaterThan(0);
    for (const d of l.lods) {
      expect(d.levels, d.name).toBe(3);
      expect(d.shown, d.name).toBe(1);
    }
  }
  expect(all.find((l) => l.id === 'cooking-fire').lods.map((d) => d.name)).toEqual([
    'cooking-fire:bonfire',
    'cooking-fire:cooking-set-spit',
    'cooking-fire:cooking-set-pot',
  ]);
  // each bottle home: the bottle and its liquid, both at her levels
  for (const h of HOMES)
    expect(all.find((l) => l.id === `home-${h}`).lods.map((d) => d.name)).toEqual([
      `home-${h}:upper-years-dwellings-${h}`,
      `home-${h}:upper-years-dwellings-${h}-liquid`,
    ]);
  expect(errors).toEqual([]);
});

test('?props=old: no landmark models, the same solids', async ({ page }) => {
  const { errors, draw } = await openGame(page);
  const now = await page.evaluate(() => __h.colliders().length);
  const old = await page.context().newPage();
  const o = await openGame(old, '&props=old');
  await o.draw(2);
  await old.waitForTimeout(1500);
  expect(await landmarks(old)).toEqual([]);
  expect(await old.evaluate(() => __h.colliders().length)).toBe(now);
  await draw(1);
  expect(errors).toEqual([]);
  expect(o.errors).toEqual([]);
});

// The furniture inside the tents (src/world/tentInsides.ts): a standing camp shows Astra's stool, pantry box, food
// bowl and mat; they switch to their lighter level and then vanish with distance; a claim (no tent yet) has none;
// all camps together cost at most 8 draws; ?props=old (the old tents file) draws none.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const items = (page) =>
  page.evaluate(() => {
    const g = __h.scene.getObjectByName('tentInsides');
    return g ? g.children.filter((m) => m.visible && m.count > 0).map((m) => [m.name, m.count]).sort() : null;
  });

async function camps(page) {
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await feed(page, {
    type: 'camps', v: 1, seq: 2,
    camps: [
      { playerId: 'p_me', name: 'Me', tent: { x: me[0] + 4, z: me[1], shape: 'ridge', colour: '#7a9a8a' } },
      { playerId: 'p2', name: 'Bramble', tent: { x: me[0] + 4, z: me[1] + 6, shape: 'dome', colour: '#c88a5a' } },
      { playerId: 'p3', name: 'Moss', claim: { x: me[0] - 6, z: me[1], shape: 'lean-to', colour: '#8a7aa0', standsAt: Date.now() + 3600_000 } },
    ],
  });
  return me;
}

test('standing tents show their furniture; it gets lighter then goes with distance; claims have none', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await camps(page);
  await expect.poll(() => page.evaluate(() => __h.camps().filter((c) => c.drawn).length)).toBe(3);
  await step(2);
  // two tents × four items, at full detail, in four instanced meshes
  expect(await items(page)).toEqual([['inside:food-bowl', 2], ['inside:mat', 2], ['inside:pantry-box', 2], ['inside:stool', 2]]);
  expect(await page.evaluate(() => __h.insidesDraws())).toBeLessThanOrEqual(8);
  // 25 m away: the lighter level
  await page.evaluate(([x, z]) => __h.set(x - 21, z, 0, 0), me);
  await step(2);
  expect((await items(page)).map(([n]) => n)).toEqual(['inside:food-bowl_lod1', 'inside:mat_lod1', 'inside:pantry-box_lod1', 'inside:stool_lod1']);
  // 50 m away: none
  await page.evaluate(([x, z]) => __h.set(x - 46, z, 0, 0), me);
  await step(2);
  expect(await items(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('?props=old: the old tents, no furniture', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(1);
  await camps(page);
  await expect.poll(() => page.evaluate(() => __h.camps().filter((c) => c.drawn).length)).toBe(3);
  await step(2);
  expect(await items(page) ?? []).toEqual([]);
  expect(errors).toEqual([]);
});

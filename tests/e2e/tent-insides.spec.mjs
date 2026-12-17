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

// what the camera sees from where it stands: at the camps, 25 m off, 50 m off
const VIEWS = [0, -21, -46];
async function look(page, step, me) {
  const out = [];
  for (const dx of VIEWS) {
    await page.evaluate(([x, z]) => __h.set(x, z, 0, 0), [me[0] + dx, me[1]]);
    await step(2);
    out.push(Object.fromEntries((await items(page)) ?? []));
  }
  return out;
}
/** Only these camps' furniture: what was there before them (the cast's tents, src/core/npc-tents.ts) taken away. */
const minus = (now, before) =>
  Object.entries(now)
    .map(([k, n]) => [k, n - (before[k] ?? 0)])
    .filter(([, n]) => n > 0)
    .sort();

test('standing tents show their furniture; it gets lighter then goes with distance; claims have none', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await step(30); // the tents file loads and the cast's tents stand
  await page.waitForTimeout(500);
  const before = await look(page, step, me);
  await page.evaluate(([x, z]) => __h.set(x, z, 0, 0), me);
  await camps(page);
  await expect.poll(() => page.evaluate(() => __h.camps().filter((c) => c.drawn).length)).toBe(3);
  const after = await look(page, step, me);
  // two tents × four items, at full detail
  expect(minus(after[0], before[0])).toEqual([['inside:food-bowl', 2], ['inside:mat', 2], ['inside:pantry-box', 2], ['inside:stool', 2]]);
  expect(await page.evaluate(() => __h.insidesDraws())).toBeLessThanOrEqual(8);
  // 25 m away: the lighter level
  expect(minus(after[1], before[1])).toEqual([['inside:food-bowl_lod1', 2], ['inside:mat_lod1', 2], ['inside:pantry-box_lod1', 2], ['inside:stool_lod1', 2]]);
  // 50 m away: none
  expect(minus(after[2], before[2])).toEqual([]);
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

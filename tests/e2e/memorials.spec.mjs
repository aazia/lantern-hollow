// Memorial trees in the world (src/world/memorials.ts): each memorial from the server stands at its spot as Astra's
// tree of the right stage (memorialStage) at three levels (25 / 60 m), scaled by growth, facing the river; a change
// of stage cross-fades over 3 s and leaves one tree; one that goes is removed. Not solid. ?props=old draws none.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
// a frame first: the world follows the server's list in its frame update
const trees = (page) =>
  page.evaluate(() => {
    __h.step(1 / 60, false);
    return __h.memorialTrees();
  });

async function online(page) {
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  return page.evaluate(() => [__h.P.x, __h.P.z]);
}
const memorial = (id, name, x, z, growth) => ({ id, name, x, z, diedAt: Date.now() - 1000, growth });

test('each memorial stands as the tree of its stage; a new stage cross-fades in; a removed one goes', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const [x, z] = await online(page);
  const list = [
    memorial('m1', 'Kip', x + 3, z, 0.1),
    memorial('m2', 'Wren', x + 3, z + 4, 0.5),
    memorial('m3', 'Ash', x - 3, z + 4, 0.9),
  ];
  await feed(page, { type: 'memorials', v: 1, seq: 2, memorials: list });
  await expect.poll(() => trees(page).then((t) => t.filter((x) => x.stage).length), { timeout: 30_000 }).toBe(3);
  expect((await trees(page)).map((t) => [t.id, t.stage, t.kin])).toEqual([
    ['m1', 'seedling', 'drifter'],
    ['m2', 'young', 'drifter'],
    ['m3', 'mature', 'drifter'],
  ]);
  const shape = await page.evaluate(() =>
    ['m1', 'm3'].map((id) => {
      const g = __h.scene.getObjectByName('memorial:' + id);
      const lod = g.children.find((c) => c.isLOD);
      return { levels: lod.levels.map((l) => l.distance), scale: lod.levels[0].object.scale.x, solid: g.userData.solid ?? false };
    }),
  );
  expect(shape[0]).toMatchObject({ levels: [0, 25, 60], solid: false });
  expect(shape[0].scale).toBeCloseTo(0.1, 3); // growth × size 1
  expect(shape[1].scale).toBeCloseTo(0.9, 3);

  // Kip's tree grows past 0.20: the sapling fades in over the seedling, then only it is left
  list[0] = { ...list[0], growth: 0.25 };
  await feed(page, { type: 'memorials', v: 1, seq: 3, memorials: list });
  await expect.poll(() => trees(page).then((t) => t[0]), { timeout: 30_000 }).toMatchObject({ stage: 'sapling', fading: true });
  await step(200); // past 3 s of game time
  expect((await trees(page))[0]).toMatchObject({ stage: 'sapling', fading: false });
  expect(await page.evaluate(() => __h.scene.getObjectByName('memorial:m1').children.filter((c) => c.isLOD).length)).toBe(1);

  // the server's list loses one (it never should, but the client follows it)
  await feed(page, { type: 'memorials', v: 1, seq: 4, memorials: list.slice(0, 2) });
  await step(1);
  expect((await trees(page)).map((t) => t.id)).toEqual(['m1', 'm2']);
  expect(await page.evaluate(() => !!__h.scene.getObjectByName('memorial:m3'))).toBe(false);
  expect(errors).toEqual([]);
});

test('?props=old: no trees drawn (the map still has them)', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(1);
  const [x, z] = await online(page);
  await feed(page, { type: 'memorials', v: 1, seq: 2, memorials: [memorial('m1', 'Kip', x + 3, z, 0.5)] });
  await step(5);
  expect(await trees(page)).toEqual([]);
  expect(errors).toEqual([]);
});

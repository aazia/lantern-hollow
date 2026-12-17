// The tent frog (src/world/tentFrog.ts): one per standing tent (none on a bare claim), on its lily pad at frogSpot
// beside the door, owned by the tent's player (userData.kind 'tent-frog', for client's frog card via tentFrogOf),
// 15 cm whatever the tent, three levels at 8 and 20 m; it idles (its joints move); it goes with its tent.
// ?props=old has no frog (client's placeholder stands in).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);

async function camps(page, seq, list) {
  await feed(page, { type: 'camps', v: 1, seq, camps: list });
}

test('one frog per standing tent, on its pad by the door; it idles; it goes with the tent', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  const tents = [
    { playerId: 'p_me', name: 'Me', tent: { x: me[0] + 3, z: me[1], shape: 'lean-to', colour: '#6a8a5a' } },
    { playerId: 'p2', name: 'Bramble', tent: { x: me[0] + 3, z: me[1] + 6, shape: 'ridge', colour: '#a85a3a' } },
    { playerId: 'p3', name: 'Moss', claim: { x: me[0] - 6, z: me[1], shape: 'dome', colour: '#8a7aa0', standsAt: Date.now() + 3600_000 } },
  ];
  await camps(page, 2, tents);
  await expect.poll(() => page.evaluate(() => __h.tentFrogs().frogs)).toBe(2);
  const f = await page.evaluate(() => {
    const g = __h.scene.getObjectByName('tentFrog:p_me');
    const t = __h.scene.getObjectByName('tent:p_me');
    const lod = g.children[0];
    return {
      kind: g.userData.kind,
      owner: g.userData.owner,
      fromTent: Math.hypot(g.position.x - t.position.x, g.position.z - t.position.z),
      scale: g.scale.x,
      levels: lod.levels.map((l) => l.distance),
      claimFrog: !!__h.scene.getObjectByName('tentFrog:p3'),
    };
  });
  expect(f).toMatchObject({ kind: 'tent-frog', owner: 'p_me', scale: 1, levels: [0, 8, 20], claimFrog: false });
  expect(f.fromTent).toBeGreaterThan(0.8);
  expect(f.fromTent).toBeLessThan(1.3);
  // it idles: a joint of the near level moves between frames
  const pose = () =>
    page.evaluate(() => {
      const b = __h.scene.getObjectByName('tentFrog:p_me').getObjectByName('throat');
      return [b.position.y, b.scale.x, b.quaternion.x, b.quaternion.w].map((v) => v.toFixed(5)).join();
    });
  await page.evaluate(([x, z]) => __h.set(x + 1, z, 0, 0), me);
  await step(2);
  const a = await pose();
  await step(40);
  expect(await pose()).not.toBe(a);
  // Bramble's tent comes down: their frog goes too
  await camps(page, 3, [tents[0], tents[2]]);
  await expect.poll(() => page.evaluate(() => __h.tentFrogs().frogs)).toBe(1);
  expect(await page.evaluate(() => !!__h.scene.getObjectByName('tentFrog:p2'))).toBe(false);
  expect(errors).toEqual([]);
});

test('?props=old: no tent frog', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await camps(page, 2, [{ playerId: 'p_me', name: 'Me', tent: { x: me[0] + 3, z: me[1], shape: 'dome', colour: '#6a8a5a' } }]);
  await expect.poll(() => page.evaluate(() => __h.camps()[0].drawn)).toBe(1);
  expect(await page.evaluate(() => __h.tentFrogs().frogs)).toBe(0);
  expect(errors).toEqual([]);
});

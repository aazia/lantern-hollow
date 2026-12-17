// The hollow's goblins give way to the server's townspeople: none walks into Hank (Hank-slice report).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('a walking goblin steps out of a townsperson it would stand inside', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const g = await page.evaluate(() => __h.goblins().find((b) => !b.act || b.act === 'kid'));
  expect(g).toBeTruthy();
  const spots = (x, z) => [{ x, z }];
  // Hank stands exactly where the goblin is
  await page.evaluate(
    ({ x, z, spots }) =>
      __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
        npcs: [{ id: 'hank', name: 'Hank Walden', x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots }] }),
    { x: g.x, z: g.z, spots: spots(g.x, g.z) },
  );
  await step(20);
  const near = await page.evaluate(() => {
    const h = __h.townsfolk().find((t) => t.id === 'hank');
    return Math.min(...__h.goblins().filter((b) => !b.act || b.act === 'kid').map((b) => Math.hypot(b.x - h.x, b.z - h.z)));
  });
  expect(near).toBeGreaterThanOrEqual(0.85);
  expect(errors).toEqual([]);
});

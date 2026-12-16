// An NPC on an errand (backend2's #329; chess, docs/design/chess.md): the town draws it walking the server's path at its
// pace from when it set out, then sitting at the seat facing the board, then walking home; never "talking" on the way.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const at = { x: -12, z: 112 };
const hank = (errand, extra = {}) => ({
  id: 'hank', name: 'Hank Walden', x: at.x, y: 0, z: at.z, rotY: 0, routeOffsetMs: 0, pausedAt: 1,
  spots: [], errand, ...extra,
});
const welcome = (page, npcs) =>
  page.evaluate(
    (npcs) => __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs }),
    npcs,
  );
const me = (page) => page.evaluate(() => __h.townsfolk().find((t) => t.id === 'hank'));

test('walks the path from when it set out, then sits at the seat facing the board', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(({ x, z }) => __h.set(x + 4, z + 4, 0, 0), at);
  const now = await page.evaluate(() => Date.now());
  // 20 m along +x at 1 m/s, set out 5 s ago: about 5 m along
  const path = [{ x: at.x - 10, z: at.z }, { x: at.x + 10, z: at.z }];
  await welcome(page, [hank({ path, startedAt: now - 5000, speedMps: 1, seat: { x: at.x + 10, z: at.z + 0.9, rotY: Math.PI } })]);
  await step(5);
  const walking = await me(page);
  expect(walking.tx).toBeGreaterThan(at.x - 6);
  expect(walking.tx).toBeLessThan(at.x - 4);
  expect(Math.abs(walking.tz - at.z)).toBeLessThan(0.01);
  expect(walking.clip).not.toBe('talk');
  // set out long ago: seated at the seat, facing it
  await welcome(page, [hank({ path, startedAt: now - 60_000, speedMps: 1, seat: { x: at.x + 10, z: at.z + 0.9, rotY: Math.PI } })]);
  await step(120);
  const seated = await me(page);
  expect(seated.tx).toBeCloseTo(at.x + 10, 5);
  expect(seated.tz).toBeCloseTo(at.z + 0.9, 5);
  expect(Math.abs(Math.atan2(Math.sin(seated.rotY - Math.PI), Math.cos(seated.rotY - Math.PI)))).toBeLessThan(0.1);
  expect(seated.clip).not.toBe('talk');
  // home again (no seat), then no errand: back to the server's pose
  await welcome(page, [hank({ path: [path[1], path[0]], startedAt: now - 60_000, speedMps: 1 })]);
  await step(5);
  expect((await me(page)).tx).toBeCloseTo(at.x - 10, 5);
  await welcome(page, [hank(undefined)]);
  await step(5);
  expect((await me(page)).tx).toBeCloseTo(at.x, 5);
  expect(errors).toEqual([]);
});

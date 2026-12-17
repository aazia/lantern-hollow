// The cast's tents (src/player/camps.ts, src/core/npc-tents.ts): Bernardo's stands from the start, even solo, as a
// regular tent with furniture and the claim stake but no frog; Augie's goes up once he has been seen in the town
// (sticky: it stays when he walks out of range); ?props=old draws neither.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const has = (page, name) => page.evaluate((n) => !!__h.scene.getObjectByName(n), name);

test("Bernardo's tent stands solo; Augie's goes up when he arrives and stays", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await expect.poll(async () => { await step(1); return has(page, 'tent:npc:bernardo'); }, { timeout: 20_000 }).toBe(true);
  expect(await has(page, 'stake:npc:bernardo')).toBe(true);
  expect(await has(page, 'tentFrog:npc:bernardo')).toBe(false);
  const at = await page.evaluate(() => { const t = __h.scene.getObjectByName('tent:npc:bernardo'); return [t.position.x, t.position.z]; });
  expect(at).toEqual([-13.4, 93.05]);
  expect(await has(page, 'tent:npc:augie')).toBe(false);

  // Augie arrives (a snapshot with him in it), then walks out of range (a snapshot without him)
  await page.evaluate(() => __h.fakeOnline());
  const npc = { id: 'augie', name: 'Augie Obscura', x: 12, y: 0, z: 100, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] };
  await page.evaluate((n) => __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [n] }), npc);
  await expect.poll(async () => { await step(1); return has(page, 'tent:npc:augie'); }, { timeout: 20_000 }).toBe(true);
  await page.evaluate(() => __h.net({ type: 'welcome', v: 1, seq: 2, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] }));
  await step(3);
  expect(await has(page, 'tent:npc:augie')).toBe(true);
  expect(errors).toEqual([]);
});

test('?props=old: no cast tents drawn', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(10);
  await page.waitForTimeout(1500);
  await step(2);
  expect(await has(page, 'tent:npc:bernardo')).toBe(false);
  expect(errors).toEqual([]);
});

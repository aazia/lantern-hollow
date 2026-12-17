// First steps (survival.md §16.7 step 1): one hint at a time, each gone once done, then never again.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const state = (page) => page.evaluate(() => __h.arrival());

test('look, walk, A, then the tent hint; once done, not shown again', async ({ page }) => {
  const { errors, step } = await openGame(page, '&arrival');
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await feed(page, { type: 'inventory', v: 1, seq: 2, capacity: 16, items: [{ item: 'tent-kit', qty: 1 }] });
  await step(2);
  expect(await state(page)).toMatchObject({ step: 'look', text: '← → to look around' });
  await expect(page.locator('#arrivalHint')).toBeVisible();
  const at = await page.evaluate(() => [__h.P.x, __h.P.z, __h.yaw ?? 0]);
  await page.evaluate(([x, z]) => __h.set(x, z, Math.PI / 2 + 0.2, 0), at);
  await step(2);
  expect((await state(page)).step).toBe('walk');
  await page.evaluate(([x, z]) => __h.set(x + 6, z, Math.PI / 2 + 0.2, 0), at);
  await step(2);
  expect((await state(page)).step).toBe('act');
  await page.keyboard.press('KeyA');
  await step(1);
  expect((await state(page)).step).toBe(null); // the actions list is up: the hint steps aside
  await page.keyboard.press('KeyA');
  await step(2);
  expect(await state(page)).toMatchObject({ step: 'tent', text: /away from the water/ });
  await feed(page, {
    type: 'camps', v: 1, seq: 4,
    camps: [{ playerId: 'p_me', name: 'Me', claim: { x: at[0] + 30, z: at[1], shape: 'ridge', colour: '#7a9a8a', standsAt: Date.now() + 3600_000 } }],
  });
  await step(2);
  expect(await state(page)).toMatchObject({ done: true, step: null });
  await expect(page.locator('#arrivalHint')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('lh_arrival_done'))).toBe('1');
  await page.reload();
  await page.waitForFunction(() => window.__ready === 1);
  expect((await state(page)).done).toBe(true);
  expect(errors).toEqual([]);
});

test('frozen screenshots (?shot) never show the hints', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await expect(page.locator('#arrivalHint')).toBeHidden();
});

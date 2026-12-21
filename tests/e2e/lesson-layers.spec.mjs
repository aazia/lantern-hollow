// What people say never covers the menus you open while it is up (the first session's A → Pick happens under the frog's
// and Simone's lines): the actions menu and the bag sit above it, and are clickable.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('the actions menu and the bag are clickable while someone is speaking', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() =>
    __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] }),
  );
  await page.evaluate(() =>
    __h.net({
      type: 'lesson', v: 1, seq: 2,
      lesson: { step: 'pick', title: 'x', line: 'y', ticks: [], say: { sayId: 's', speaker: 'simone', lines: ['One. Two. Three. Four.'] } },
    }),
  );
  await step(2);
  await expect(page.locator('#sayCard')).toBeVisible();
  const z = (sel) => page.locator(sel).evaluate((e) => Number(getComputedStyle(e).zIndex));
  await page.keyboard.press('KeyA');
  await step(1);
  await expect(page.locator('#actions')).toBeVisible();
  expect(await z('#actions')).toBeGreaterThan(await z('#sayCard'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyI');
  await step(1);
  expect(await z('#inventory')).toBeGreaterThan(await z('#sayCard'));
  expect(errors).toEqual([]);
});

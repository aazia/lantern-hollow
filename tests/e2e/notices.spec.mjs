// The first-login notices (src/ui/notices.ts; accounts.md §17 step 4): three screens before settler creation, once per
// device for now; the game's keys sleep meanwhile; ⚙ → Privacy and data shows the first again on its own. Text only.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const st = (page) => page.evaluate(() => __h.notices());

test('a new player reads three screens, then creates a settler; the second time, straight to creation', async ({
  page,
}) => {
  const { errors, step } = await openGame(page, '&create');
  expect(await st(page)).toMatchObject({ open: true, title: 'Before you step in', seen: false });
  await expect(page.locator('#creation')).toHaveCount(0);
  expect(await page.evaluate(() => __h.ui())).toBe('notices');
  await expect(page.locator('#noticesCard')).toContainText("Anthropic's AI service");
  await expect(page.locator('#noticesCard')).toContainText('18+');
  await expect(page.locator('#noticesCard .step')).toHaveText('1 of 3');
  // the game's keys sleep
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  // the longer version opens in place
  await page.locator('#noticesCard summary').click();
  await expect(page.locator('#noticesCard details')).toContainText('90 days');
  // Continue: by mouse, then by keyboard (the button has focus)
  await page.locator('#noticesCard button', { hasText: 'Continue' }).click();
  expect((await st(page)).title).toBe('People talk here');
  await expect(page.locator('#noticesCard')).toContainText('/w');
  await page.keyboard.press('Enter');
  expect((await st(page)).title).toBe('One promise');
  await page.keyboard.press('Enter');
  expect(await st(page)).toMatchObject({ open: false, seen: true });
  await expect(page.locator('#creation')).toBeVisible();
  // a second visit goes straight to creation
  await page.reload();
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  expect((await st(page)).open).toBe(false);
  await expect(page.locator('#creation')).toBeVisible();
  expect(errors).toEqual([]);
});

test('⚙ → Privacy and data shows the first screen on its own; Close returns to the game', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  expect((await st(page)).open).toBe(false);
  await page.locator('#setBtn').click();
  await page.locator('#privacyOpen').click();
  expect(await st(page)).toMatchObject({ open: true, title: 'Before you step in' });
  await expect(page.locator('#settings')).toBeHidden();
  await expect(page.locator('#noticesCard .step')).toHaveCount(0);
  await page.locator('#noticesCard button', { hasText: 'Close' }).click();
  expect((await st(page)).open).toBe(false);
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  // only screen 1 was shown: the notices aren't marked read by this
  expect((await st(page)).seen).toBe(false);
  expect(errors).toEqual([]);
});

test('per account: seen on another device counts here; seen here, the server is told', async ({ page }) => {
  const { errors } = await openGame(page);
  const welcome = (noticesSeen) => ({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [], noticesSeen });
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate((m) => __h.net(m), welcome(1));
  expect((await st(page)).seen).toBe(true);
  expect((await page.evaluate(() => __h.sent())).noticesSeen).toEqual([]);
  // a fresh account on a device that has seen them: the server hears so
  await page.evaluate((m) => __h.net(m), welcome(null));
  expect((await page.evaluate(() => __h.sent())).noticesSeen).toEqual([1]);
  expect(errors).toEqual([]);
});

// A new account's first settler (accounts.md §17 step 5; backend1's #379), without a server: a welcome with
// `needsSettler` opens the notices then creation (no ?create); "Enter the hollow" sends `settle`; `settled` lets you in;
// a refusal reopens creation with the reason; `already_settled` lets you in too.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = (over) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_new', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [], ...over,
});
const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const settles = async (page) => (await page.evaluate(() => __h.sent())).settle;

/** Online, a first visit: the intro card up, the game not started. */
async function arrive(page, step, over = { needsSettler: true }) {
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() => __h.intro());
  await feed(page, welcome(over));
}
async function makeSettler(page, name) {
  await page.click('#creation .surprise');
  while ((await page.evaluate(() => __h.creation.state())).step < 9) await page.click('#creation .nav .skip');
  await page.fill('#creation .field input >> nth=0', name);
  await page.click('#creation .nav .next');
  await page.click('#creation .nav .enter');
}

test('needsSettler: the notices, then creation; Enter the hollow sends settle; settled lets you in', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await arrive(page, step);
  // the notices first (never read on this browser)
  expect((await page.evaluate(() => __h.notices())).open).toBe(true);
  while ((await page.evaluate(() => __h.notices())).open) await page.locator('#noticesCard button', { hasText: 'Continue' }).click();
  expect((await page.evaluate(() => __h.creation.state())).open).toBe(true);
  await makeSettler(page, 'Juniper');
  expect((await settles(page)).map((s) => s.name)).toEqual(['Juniper']);
  // waiting for the server: not in yet
  await expect(page.locator('#intro')).not.toHaveClass(/off/);
  await feed(page, { type: 'settled', v: 1, seq: 2, replyTo: 'settle1', playerId: 'p_new', name: 'Juniper' });
  await expect(page.locator('#intro')).toHaveClass(/off/);
  expect(await page.evaluate(() => __h.firstSettler())).toEqual({ held: false, asking: false });
  expect(errors).toEqual([]);
});

test('a taken name reopens creation with the reason; already_settled lets you in; no needsSettler, no creation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lh_notices_seen', '1'));
  const { errors, step } = await openGame(page);
  await arrive(page, step);
  await makeSettler(page, 'Juniper');
  await feed(page, { type: 'error', v: 1, seq: 2, code: 'settle_refused', replyTo: 'settle1', reason: 'name_taken' });
  expect(await page.evaluate(() => __h.creation.state())).toMatchObject({ open: true, step: 10 });
  await expect(page.locator('#creation .problems li')).toContainText('already goes by that name');
  await page.click('#creation .problems .fix');
  await page.fill('#creation .field input >> nth=0', 'Bramble');
  await page.click('#creation .nav .next');
  await page.click('#creation .nav .enter');
  expect((await settles(page)).map((s) => s.name)).toEqual(['Juniper', 'Bramble']);
  // held meanwhile: other answers say settle_first, quietly
  await feed(page, { type: 'error', v: 1, seq: 3, code: 'settle_first', replyTo: 'x' });
  await feed(page, { type: 'error', v: 1, seq: 4, code: 'settle_refused', replyTo: 'settle2', reason: 'already_settled' });
  await expect(page.locator('#intro')).toHaveClass(/off/);
  expect(errors).toEqual([]);
});

test('a settled account: the welcome opens nothing', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await arrive(page, step, {});
  expect((await page.evaluate(() => __h.creation.state())).open).toBe(false);
  expect((await page.evaluate(() => __h.notices())).open).toBe(false);
  expect(errors).toEqual([]);
});

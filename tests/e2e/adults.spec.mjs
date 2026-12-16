// Waits are generous: the first connection can be slow on a busy machine.
// Adults only (accounts.md §17; src/ui/adults.ts): a new account without `adult=1` is closed with 4005; the game asks
// "18 or older?"; Yes is remembered and connects again with adult=1; No is a kind "not yet" and connects no more.
// The server is stood in for here (dev identities are always adults on the real one).
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

/** Every socket the game opens: its URL. Without adult=1, closed with 4005 (a new account); with it, left open. */
async function fakeServer(page) {
  const urls = [];
  await page.routeWebSocket(/\/ws\?/, (ws) => {
    urls.push(ws.url());
    if (!/[?&]adult=1\b/.test(ws.url())) ws.close({ code: 4005, reason: 'adults_only' });
  });
  return urls;
}
const card = (page) => page.evaluate(() => __h.adults());

test('a new account: asked once; Yes remembers it and connects again with adult=1', async ({ page }) => {
  const urls = await fakeServer(page);
  const { errors, step } = await openGame(page, '&as=newcomer');
  await expect.poll(() => card(page), { timeout: 30_000 }).toEqual({ state: 'asking', title: 'Lantern Hollow is for adults' });
  expect(urls).toHaveLength(1);
  expect(urls[0]).not.toContain('adult=1');
  expect(await page.evaluate(() => __h.ui())).toBe('adults');
  // keys don't move you behind the card
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(20);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  await page.getByRole('button', { name: "Yes, I'm 18 or older" }).click();
  await expect.poll(() => urls.length, { timeout: 30_000 }).toBe(2);
  expect(urls[1]).toContain('adult=1');
  expect(await card(page)).toEqual({ state: 'hidden', title: null });
  expect(await page.evaluate(() => localStorage.getItem('lh.adult'))).toBe('1');
  // next visit on this device: adult=1 from the start, never asked
  await page.reload();
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  await expect.poll(() => urls.length, { timeout: 30_000 }).toBe(3);
  expect(urls[2]).toContain('adult=1');
  expect(await card(page)).toEqual({ state: 'hidden', title: null });
  expect(errors.filter((e) => !/WebSocket/.test(e))).toEqual([]);
});

test('No: a kind "not yet", and no more connecting', async ({ page }) => {
  const urls = await fakeServer(page);
  const { errors } = await openGame(page, '&as=newcomer');
  await expect.poll(() => card(page), { timeout: 30_000 }).toMatchObject({ state: 'asking' });
  await page.getByRole('button', { name: 'No', exact: true }).click();
  expect(await card(page)).toEqual({ state: 'notYet', title: 'Not yet' });
  await expect(page.locator('#adultsCard')).toContainText('Nothing about you has been kept');
  await page.waitForTimeout(2000);
  expect(urls).toHaveLength(1); // never connected again
  expect(await page.evaluate(() => localStorage.getItem('lh.adult'))).toBeNull();
  expect(errors.filter((e) => !/WebSocket/.test(e))).toEqual([]);
});

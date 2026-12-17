// Readable notes and a top of the screen that doesn't stack (Hank-slice report): a long note stays long enough to
// read; while you choose a tent spot, the place name card yields the top to the tent hint.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const notes = (page) => page.evaluate(() => __h.survival().notes);

test('a long note stays up longer than a short one (about 70 ms a character, 5 to 12 s)', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const long = "no fire here. The town's cooking fire is by Bernardo's stand, past the bridge and up the bank a little";
  await feed(page, { type: 'error', v: 1, seq: 5, code: 'act_refused', replyTo: 'a1', reason: 'bag full' });
  await feed(page, { type: 'error', v: 1, seq: 6, code: 'act_refused', replyTo: 'a2', reason: long });
  expect(await notes(page)).toEqual(['Bag full.', "No fire here. The town's cooking fire is by Bernardo's stand, past the bridge and up the bank a little."]);
  await page.waitForTimeout(5600);
  // the short one is gone; the long one (105 characters: 7.4 s) is still there
  expect(await notes(page)).toEqual([expect.stringMatching(/^No fire here/)]);
  await page.waitForTimeout(2400);
  expect(await notes(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('choosing a tent spot: the place card ("The river") steps aside for the tent hint', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  // stand in the river: the card names the river (or whatever is in front)
  await page.evaluate(() => __h.set(__h.rx(60), 60, 0, 0));
  await step(10);
  await expect(page.locator('#tag')).toHaveCSS('opacity', '1');
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, { type: 'inventory', v: 1, seq: 2, capacity: 16, items: [{ item: 'tent-kit', qty: 1 }] });
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Pitch your tent here' }).click();
  await expect.poll(() => page.evaluate(() => __h.tentPitch().choosing)).toBe(true);
  await step(2);
  await expect(page.locator('#pitchHint')).toBeVisible();
  await expect(page.locator('#tag')).toHaveCSS('opacity', '0');
  // putting the kit away gives it back
  await page.keyboard.press('Escape');
  await step(10);
  await expect(page.locator('#tag')).toHaveCSS('opacity', '1');
  expect(errors).toEqual([]);
});

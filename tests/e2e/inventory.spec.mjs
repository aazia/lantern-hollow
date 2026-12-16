// I = inventory, J = journal (CLAUDE.md §3), and their on-screen buttons.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const bag = (page) => page.locator('#inventory');
const book = (page) => page.locator('#journal');

test('I opens and closes the bag; empty at first; buttons show after starting', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await expect(page.locator('#bagBtn')).toBeVisible();
  await expect(page.locator('#bookBtn')).toBeHidden(); // no journal yet
  await page.keyboard.press('KeyI');
  await expect(bag(page)).toBeVisible();
  await expect(bag(page).locator('.slot')).toHaveCount(16);
  await expect(bag(page)).toContainText('Nothing in here yet');
  await page.keyboard.press('KeyI');
  await expect(bag(page)).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});

test('the Bag button toggles it; a click outside and Esc close it; a click inside does not', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await page.click('#bagBtn');
  await expect(bag(page)).toBeVisible();
  await page.click('#inventory h2');
  await expect(bag(page)).toBeVisible();
  await page.click('#bagBtn');
  await expect(bag(page)).toBeHidden();
  await page.click('#bagBtn');
  await page.mouse.click(4, 4); // the very corner: outside the panel even on CI's small window
  await expect(bag(page)).toBeHidden();
  await page.keyboard.press('KeyI');
  await page.keyboard.press('Escape');
  await expect(bag(page)).toBeHidden();
  // after a mouse click the button keeps no focus, so Space and Enter don't press it again
  await page.click('#bagBtn');
  await page.click('#bagBtn');
  await page.keyboard.press('Enter');
  await expect(bag(page)).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('chat');
});

test('items show with a name and description on hover; counts show; unknown ids are text; updates re-render an open bag', async ({ page }) => {
  const { errors, step } = await openGame(page, '&dev');
  await step(2);
  await page.keyboard.press('KeyI');
  const kit = bag(page).locator('.slot[data-item="tent-kit"]');
  await expect(kit).toHaveCount(1);
  await kit.hover();
  await expect(bag(page).locator('.detail b')).toHaveText('Tent kit');
  await expect(bag(page).locator('.detail p')).toContainText('A rolled tent, cord and pegs');
  await page.evaluate(() => {
    __h.setInventory({ capacity: 16, items: [
      { item: 'tent-kit', qty: 1 },
      { item: 'tent-kit', qty: 1 },
      { item: 'tent-kit', qty: 1 },
      { item: 'mystery-<b>x</b>', qty: 4 },
    ] });
  });
  const odd = bag(page).locator('.slot').nth(3);
  await expect(odd.locator('small')).toHaveText('4');
  await odd.hover();
  await expect(bag(page).locator('.detail b')).toHaveText('mystery-<b>x</b>'); // unknown id: shown as text, never HTML
  await expect(bag(page).locator('.slot[data-item]')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('J does nothing without a journal; with one (?dev) J and its button open it', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await page.keyboard.press('KeyJ');
  await expect(book(page)).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  await page.evaluate(() => __h.setJournal(true));
  await expect(page.locator('#bookBtn')).toBeVisible();
  await page.keyboard.press('KeyJ');
  await expect(book(page)).toBeVisible();
  await expect(book(page)).toContainText('Your journal');
  await page.keyboard.press('KeyJ');
  await expect(book(page)).toBeHidden();
  await page.click('#bookBtn');
  await expect(book(page)).toBeVisible();
  // only one panel at a time: the bag button swaps to the bag
  await page.click('#bagBtn');
  await expect(book(page)).toBeHidden();
  await expect(bag(page)).toBeVisible();
});

test('typing i or j in chat opens nothing; you can walk with the bag open', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await page.keyboard.press('Enter');
  await page.keyboard.type('ij');
  await expect(bag(page)).toBeHidden();
  await page.keyboard.press('Enter');
  await page.keyboard.press('KeyI');
  const a = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await page.keyboard.down('ArrowUp'); await step(30); await page.keyboard.up('ArrowUp');
  const b = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.3);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#inventory')).cursor)).not.toBe('none');
});

test('on a small window the open bag never covers its own button', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 270 });
  const { step } = await openGame(page);
  await step(2);
  await page.click('#bagBtn');
  await expect(bag(page)).toBeVisible();
  await page.click('#bagBtn', { timeout: 5000 }); // no force: fails if the panel sits on top of it
  await expect(bag(page)).toBeHidden();
});

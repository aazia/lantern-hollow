// A = what can be done here (CLAUDE.md §3): the menu lists only the actions that apply where you stand.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const menu = (page) => page.locator('#actions');
const items = (page) => page.locator('#actions button span').allTextContents();
const inRiver = (page) => page.evaluate(() => { const z = 100; __h.set(__h.rx(z), z, 0, 0.05); });
const onDryLand = (page) => page.evaluate(() => { const z = 100; __h.set(__h.rx(z) - __h.rw(z) - 6, z, 0, 0.05); });

test('A on dry land: nothing to do yet; A again closes', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await onDryLand(page); await step(2);
  await page.keyboard.press('KeyA');
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toContainText('Nothing to do here… yet.');
  expect(await page.evaluate(() => __h.ui())).toBe('actions');
  await page.keyboard.press('KeyA');
  await expect(menu(page)).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});

test('A in the river offers Dive here; 1 picks it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await inRiver(page); await step(2);
  await page.keyboard.press('KeyA');
  expect(await items(page)).toEqual(['Dive here']);
  await page.keyboard.press('Digit1');
  await expect(menu(page)).toBeHidden();
  await step(41); // a whole fade (39 steps of game time) and then some: long enough for any switch to show
  expect(await page.evaluate(() => __h.mode())).toBe('uw');
  // underwater: Surface, picked with the mouse
  await page.keyboard.press('KeyA');
  expect(await items(page)).toEqual(['Surface']);
  await page.locator('#actions button', { hasText: 'Surface' }).click();
  await step(41); // a whole fade (39 steps of game time) and then some: long enough for any switch to show
  expect(await page.evaluate(() => __h.mode())).toBe('land');
  expect(errors).toEqual([]);
});

test('the open menu follows you: walking out of the river takes Dive away', async ({ page }) => {
  const { step } = await openGame(page);
  await inRiver(page); await step(2);
  await page.keyboard.press('KeyA');
  expect(await items(page)).toEqual(['Dive here']);
  await onDryLand(page); await step(1);
  expect(await items(page)).toEqual([]);
  await expect(menu(page)).toContainText('Nothing to do here… yet.');
  await page.keyboard.press('Digit1'); // nothing listed: nothing happens
  await step(41); // a whole fade (39 steps of game time) and then some: long enough for any switch to show
  expect(await page.evaluate(() => __h.mode())).toBe('land');
});

test('a click outside or Esc closes the menu; a click inside does not', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await page.keyboard.press('KeyA');
  await page.click('#actions b');
  await expect(menu(page)).toBeVisible();
  await page.mouse.click(30, 30);
  await expect(menu(page)).toBeHidden();
  await page.keyboard.press('KeyA');
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
});

test('number keys do nothing while the menu is closed, and typing "a" in chat does not open it', async ({ page }) => {
  const { step } = await openGame(page);
  await inRiver(page); await step(2);
  await page.keyboard.press('Digit1');
  await step(41); // a whole fade (39 steps of game time) and then some: long enough for any switch to show
  expect(await page.evaluate(() => __h.mode())).toBe('land');
  await page.keyboard.press('Enter');
  await page.keyboard.type('a');
  await expect(menu(page)).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('chat');
});

test('you can still walk while the menu is open, and the cursor is never hidden over it', async ({ page }) => {
  const { step } = await openGame(page);
  await onDryLand(page); await step(2);
  await page.keyboard.press('KeyA');
  const a = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await page.keyboard.down('ArrowUp'); await step(30); await page.keyboard.up('ArrowUp');
  const b = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.3);
  const c = await page.evaluate(() => getComputedStyle(document.querySelector('#actions')).cursor);
  expect(c).not.toBe('none');
});

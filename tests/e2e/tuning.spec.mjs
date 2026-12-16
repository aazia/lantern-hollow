import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('backquote shows and hides the tuning panel; it starts hidden', async ({ page }) => {
  const { errors } = await openGame(page);
  const panel = page.locator('#tuning');
  await expect(panel).toBeHidden();
  await page.keyboard.press('Backquote');
  await expect(panel).toBeVisible();
  await expect(panel.locator('legend')).toHaveText(['move', 'hunger', 'controls', 'cursor', 'chat', 'jump', 'camera', 'look']);
  await page.keyboard.press('Backquote');
  await expect(panel).toBeHidden();
  expect(errors).toEqual([]);
});

test('a slider changes the value live, and keys pressed in the panel do not move you', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(10);
  await page.keyboard.press('Backquote');
  const walk = page.locator('#tuning .tune-row', { hasText: 'walk' }).first();
  const range = walk.locator('input[type=range]');
  await range.focus();
  const before = await page.evaluate(() => ({ x: window.__h.P.x, z: window.__h.P.z }));
  // arrow keys on a focused slider adjust the slider, not the player
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  const after = await page.evaluate(() => ({ x: window.__h.P.x, z: window.__h.P.z }));
  expect(after).toEqual(before);
  await expect(walk.locator('output')).not.toHaveText('2.6');
  expect(errors).toEqual([]);
});

test('Copy values gives the current values as JSON', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { errors } = await openGame(page);
  await page.keyboard.press('Backquote');
  await page.locator('#tuning button', { hasText: 'Copy values' }).click();
  await expect(page.locator('#tuning button', { hasText: 'Copied' })).toBeVisible();
  const json = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
  expect(json.move.walk).toBe(2.6);
  expect(Object.keys(json)).toEqual(['move', 'hunger', 'controls', 'cursor', 'chat', 'jump', 'camera', 'look']);
  expect(errors).toEqual([]);
});

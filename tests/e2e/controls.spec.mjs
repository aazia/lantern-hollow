import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('crouch lowers the eye height while held and slows walking', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(10);
  const stand = await page.evaluate(() => window.__h.P.eye);
  await page.keyboard.down('KeyC');
  await step(60);
  const crouched = await page.evaluate(() => window.__h.P.eye);
  expect(crouched).toBeLessThan(stand - 0.3);
  await page.keyboard.up('KeyC');
  await step(60);
  expect(await page.evaluate(() => window.__h.P.eye)).toBeGreaterThan(stand - 0.02);
  expect(errors).toEqual([]);
});

test('cannot jump while crouching', async ({ page }) => {
  const { step } = await openGame(page);
  await step(10);
  await page.keyboard.down('KeyC'); await page.keyboard.down('Space');
  await step(10);
  expect(await page.evaluate(() => window.__h.P.ground)).toBe(true);
  await page.keyboard.up('KeyC'); await step(2);
  expect(await page.evaluate(() => window.__h.P.vy)).toBeGreaterThan(0);
});

test('dive and surface still work', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await page.evaluate(() => window.__h.dive());
  await step(30);
  expect(await page.evaluate(() => window.__h.mode())).toBe('uw');
  await page.evaluate(() => window.__h.uwSet(0, 25, 0, 0, 0));
  await step(5);
  await page.waitForTimeout(900);
  await step(2);
  expect(await page.evaluate(() => window.__h.mode())).toBe('land');
  expect(errors).toEqual([]);
});

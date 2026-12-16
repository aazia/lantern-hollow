// The one place the e2e suite draws: a real frame on land and underwater at both qualities, without errors.
// (Every other test steps game logic only; tools/shot.mjs and the visual comparisons cover how it looks.)
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('draws a frame on land and underwater, at high and low quality, with no errors', async ({ page }) => {
  const { errors, draw } = await openGame(page, '&q=high');
  await draw(1);
  await page.evaluate(() => __h.setQuality('low'));
  await draw(1);
  await page.evaluate(() => __h.dive());
  await draw(1);
  expect(await page.evaluate(() => __h.mode())).toBe('uw');
  expect(errors).toEqual([]);
});

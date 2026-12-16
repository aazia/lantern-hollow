// The ghost look (survival.md §16.6; decisions/2026-12-16-visuals-ghost-look.md): it fades in when you become a ghost,
// follows how far back you are, fades out when you return, and never errors. Alive it's off entirely: the riverbank
// golden (riverbank.spec.mjs) checks the alive picture is unchanged.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('the ghost look fades in, follows the way back, and fades out', async ({ page }) => {
  const { errors, step, draw } = await openGame(page);
  await step(1);
  const look = () => page.evaluate(() => window.__h.ghostLook());
  expect(await look()).toMatchObject({ on: false, amount: 0 });
  await page.evaluate(() => window.__h.ghostLook(true, 0));
  await step(30); // half a second: fading in
  const early = (await look()).amount;
  expect(early).toBeGreaterThan(0);
  await draw(180); // past the fade, and drawn: the shader compiles and runs
  const full = await look();
  expect(full.amount).toBeGreaterThan(early);
  expect(full.fade).toBe(1);
  await page.evaluate(() => window.__h.ghostLook(true, 0.8));
  await draw(2);
  expect(await look()).toMatchObject({ on: true, progress: 0.8 });
  await page.evaluate(() => window.__h.ghostLook(false, 0));
  await draw(180);
  expect(await look()).toMatchObject({ on: false, fade: 0, amount: 0 });
  expect(errors).toEqual([]);
});

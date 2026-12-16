// Architecture safety test (c): the fixed riverbank camera (CLAUDE.md §10) must look the same after a refactor.
// The world is deterministic under ?shot (frozen clock, frames stepped by hand), so the picture is too, on one
// machine. GPUs and drivers differ, so each platform and window size keeps its own baseline: -darwin from a Mac
// (both sizes), -linux from CI's software renderer at 480×270 (taken from a failed run's artifact the first time).
// Regenerate only on purpose: npx playwright test riverbank --update-snapshots.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('the riverbank looks exactly as recorded', async ({ page }) => {
  const { errors, draw } = await openGame(page);
  await draw(90); // the spawn point, looking downstream (tools/shot.mjs)
  // alive: the ghost look is off entirely (its shader branch is skipped), so this picture is the alive one
  expect(await page.evaluate(() => window.__h.ghostLook().amount)).toBe(0);
  // the world only: the HUD, buttons and panels have their own tests
  await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
  // named by window size too, so a Mac can also run the CI-size setup (CI=1) against its own baseline
  const { width, height } = page.viewportSize();
  await expect(page.locator('canvas').first()).toHaveScreenshot(`riverbank-${width}x${height}.png`, {
    // a refactor must not move anything: allow only a few pixels of rasteriser noise
    maxDiffPixelRatio: 0.001,
    animations: 'disabled',
    // it waits for two identical captures in a row; CI's software renderer is slow to capture
    timeout: 60000,
  });
  expect(errors).toEqual([]);
});

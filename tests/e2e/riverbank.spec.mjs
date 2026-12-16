// Architecture safety test (c): the fixed riverbank camera (CLAUDE.md §10) must look the same after a refactor.
// The world is deterministic under ?shot (frozen clock, frames stepped by hand), so the picture is too, on one
// machine. GPUs and drivers differ, so each platform keeps its own baseline (Playwright names them -darwin, -linux):
// darwin from a Mac with a GPU at 1280×720, linux from CI's software renderer at 480×270 (download it from a failed
// run's artifact the first time). Regenerate only on purpose: npx playwright test riverbank --update-snapshots.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

test('the riverbank looks exactly as recorded', async ({ page }) => {
  const { errors, draw } = await openGame(page);
  await draw(90); // the spawn point, looking downstream (tools/shot.mjs)
  // the world only: the HUD, buttons and panels have their own tests
  await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
  await expect(page.locator('canvas').first()).toHaveScreenshot('riverbank.png', {
    // a refactor must not move anything: allow only a few pixels of rasteriser noise
    maxDiffPixelRatio: 0.001,
    animations: 'disabled',
  });
  expect(errors).toEqual([]);
});

// Eye clearance (camera part B, src/core/eyeClearance.ts): crouched on a steep bank the eye rises a little and tips
// up, eased (at once under reduced motion); on open ground nothing changes.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const STEEP = { x: -11.5, z: -50, yaw: 1.57 }; // a bank by the path (found by scanning the terrain)

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`crouched on a steep bank the eye clears the ground (${reducedMotion}); open ground: nothing`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const { errors, step } = await openGame(page);
    await step(5);
    expect(await page.evaluate(() => __h.eyeClear())).toEqual({ lift: 0, tilt: 0 }); // where you arrive
    await page.evaluate(({ x, z, yaw }) => __h.set(x, z, yaw, 0), STEEP);
    await page.keyboard.down('ArrowDown');
    await step(90);
    const c = await page.evaluate(() => __h.eyeClear());
    expect(c.lift).toBeGreaterThan(0.05);
    expect(c.tilt).toBeGreaterThan(0.03);
    // placed there again, already crouched: eased over a few steps, or (reduced motion) there at once
    await page.evaluate(({ x, z, yaw }) => __h.set(x, z, yaw, 0), STEEP);
    await step(1);
    const first = await page.evaluate(() => __h.eyeClear());
    if (reducedMotion === 'reduce') expect(first.lift).toBeCloseTo(c.lift, 3);
    else expect(first.lift).toBeLessThan(c.lift / 2);
    await page.keyboard.up('ArrowDown');
    expect(errors).toEqual([]);
  });
}

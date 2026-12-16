// Safety net for the architecture refactor (step 1b): moving the player's code must not change how you move. From a
// fixed pose, a fixed script of real key presses (walk, turn, run, a double-tap jump, crouch, wade into the river,
// dive, swim, rise) runs with fixed frame steps, and your pose every 10 frames must match the recording to 1e-6.
// Real time matters in two places, both pinned: the double-tap reads the events' timestamps (its gap is held well
// inside the window, and every other ↑ press waits well outside it), and diving switches worlds on a real timer
// (waited out with no frames running).
// Regenerate on purpose only: see golden/README.md.
import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const GOLDEN = new URL('./golden/movetrace.json', import.meta.url);
const r6 = (v) => Math.round(v * 1e6) / 1e6;

test('a fixed key script moves you exactly as recorded', async ({ page }) => {
  test.setTimeout(180_000);
  const { errors } = await openGame(page);
  const trace = [];
  let frame = 0;
  const pose = () =>
    page.evaluate(() => ({
      mode: __h.mode(),
      x: __h.P.x, y: __h.P.y, z: __h.P.z,
      yaw: __h.yaw(), pitch: __h.pitch(),
      ux: __h.U.x, uy: __h.U.y, uz: __h.U.z,
    }));
  /** n frames of 1/60 s, recording your pose every 10th. */
  const run = async (n) => {
    for (let i = 0; i < n; i++) {
      await page.evaluate(() => __h.step(1 / 60, false));
      if (++frame % 10 === 0) {
        const p = await pose();
        trace.push({ frame, mode: p.mode, ...Object.fromEntries(Object.entries(p).filter(([k]) => k !== 'mode').map(([k, v]) => [k, r6(v)])) });
      }
    }
  };
  /** Hold a key for n frames. Two ↑ presses close together in real time are a jump, so unless this one is meant to be
   * the second tap, wait first. */
  const hold = async (key, n, { secondTap = false } = {}) => {
    if (key === 'ArrowUp' && !secondTap) await page.waitForTimeout(400);
    await page.keyboard.down(key);
    await run(n);
    await page.keyboard.up(key);
  };

  // start on the arrival bank, facing down the river (−z)
  await page.evaluate(() => __h.set(-7.9, 118, 0, 0));
  await run(10);
  await hold('ArrowUp', 90); // walk
  await hold('ArrowLeft', 30); // turn
  await page.keyboard.down('ShiftLeft');
  await hold('ArrowUp', 60); // run
  await page.keyboard.up('ShiftLeft');
  await hold('ArrowRight', 45);
  // double-tap ↑ to jump, then keep walking through the landing
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(60);
  await hold('ArrowUp', 60, { secondTap: true });
  await run(20);
  await page.keyboard.down('ArrowDown'); // crouch-walk
  await hold('ArrowUp', 40);
  await page.keyboard.up('ArrowDown');
  // face the river (it runs along x ≈ rx(z)) and wade in until deep enough to dive
  await page.evaluate(() => {
    const { x, z } = __h.P;
    const dx = __h.rx(z) - x;
    __h.set(x, z, dx > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
  });
  await hold('ArrowUp', 150);
  // dive: ↓ in the water starts it, but the switch to the water world comes on a real 650 ms timer (src/player/dive.ts),
  // not on a frame; wait it out with no frames running, so it always lands between the same two frames
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(1000);
  await page.keyboard.up('ArrowDown');
  await run(30);
  await hold('ArrowUp', 60); // swim
  await hold('ArrowLeft', 20);
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowUp'); // double-tap ↑ rises underwater
  await page.waitForTimeout(60);
  await hold('ArrowUp', 90, { secondTap: true });
  await run(30);

  expect(trace.length).toBeGreaterThan(60);
  expect(new Set(trace.map((t) => t.mode)).size, 'the script reaches the water world').toBeGreaterThan(1);
  if (process.env.UPDATE_GOLDEN || !existsSync(GOLDEN)) writeFileSync(GOLDEN, JSON.stringify(trace) + '\n');
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  // report the first frame that differs, not a wall of numbers
  const first = trace.findIndex((t, i) => JSON.stringify(t) !== JSON.stringify(golden[i]));
  expect(first === -1 ? null : { got: trace[first], want: golden[first] }).toBeNull();
  expect(trace.length).toBe(golden.length);
  expect(errors).toEqual([]);
});

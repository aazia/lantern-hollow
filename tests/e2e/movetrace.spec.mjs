// Safety net for the architecture refactor (step 1b): moving the player's code must not change how you move. From a
// fixed pose, a fixed script of real key presses (walk, turn, run, a double-tap jump, crouch, wade into the river,
// dive, swim, rise) runs with fixed frame steps, and your pose every 10 frames must match the recording to 1e-6.
// Real time matters in one place, pinned: the double-tap reads the events' timestamps (its gap is held well inside the
// window, and every other ↑ press waits well outside it). Diving switches worlds after 0.65 s of core time
// (src/core/move.ts: 39 steps), so the script runs those frames.
// Regenerate on purpose only: see golden/README.md.
import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const GOLDEN = new URL('./golden/movetrace.json', import.meta.url);
const r6 = (v) => Math.round(v * 1e6) / 1e6;

/**
 * The fixed key script, run at `fps` frames a second (each frame steps 1/fps s of real time; the core turns that into
 * fixed 1/60 s steps). Frame counts are written at 60 fps; at 30 fps each is halved, rounding up. Returns the trace (a
 * pose every 10 frames at 60 fps) and the final pose.
 */
async function script(page, fps) {
  const per = 60 / fps;
  const trace = [];
  let frame = 0;
  const pose = () =>
    page.evaluate(() => ({
      mode: __h.mode(),
      x: __h.P.x, y: __h.P.y, z: __h.P.z,
      yaw: __h.yaw(), pitch: __h.pitch(),
      ux: __h.U.x, uy: __h.U.y, uz: __h.U.z,
    }));
  /** n frames (counted at 60 fps), recording your pose every 10th at 60 fps. */
  const run = async (n) => {
    for (let i = 0; i < Math.ceil(n / per); i++) {
      await page.evaluate((dt) => __h.step(dt, false), 1 / fps);
      if (per === 1 && ++frame % 10 === 0) {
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
  // (z 121, not 118, since the paths PR: the old wade-in point is now under the fallen-stem bridge, B1)
  await page.evaluate(() => __h.set(-7.9, 121, 0, 0));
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
  // dive: ↓ in the water starts it, and the switch to the water world comes 39 steps (0.65 s of core time) later
  await page.keyboard.down('ArrowDown');
  await run(39);
  await page.keyboard.up('ArrowDown');
  await run(30);
  await hold('ArrowUp', 60); // swim
  await hold('ArrowLeft', 20);
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowUp'); // double-tap ↑ rises underwater
  await page.waitForTimeout(60);
  await hold('ArrowUp', 90, { secondTap: true });
  await run(30);

  return { trace, end: await pose() };
}

test('a fixed key script moves you exactly as recorded', async ({ page }) => {
  test.setTimeout(180_000);
  const { errors } = await openGame(page);
  const { trace } = await script(page, 60);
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

test('at 30 fps the same script ends where the 60 fps recording ends', async ({ page }) => {
  test.setTimeout(180_000);
  const { errors } = await openGame(page);
  const { end } = await script(page, 30);
  const golden = JSON.parse(readFileSync(GOLDEN, 'utf8'));
  const last = golden[golden.length - 1];
  expect(end.mode).toBe(last.mode);
  // the core runs the same fixed steps at any frame rate; the only gap is the two odd frame counts in the script
  // (45 and 39), which round up to one extra step each at 30 fps
  for (const k of ['ux', 'uy', 'uz']) expect(Math.abs(end[k] - last[k]), k).toBeLessThan(0.1); // measured: under 4 cm
  expect(Math.abs(end.yaw - last.yaw)).toBeLessThan(1e-3);
  expect(Math.abs(end.pitch - last.pitch)).toBeLessThan(1e-6);
  expect(errors).toEqual([]);
});

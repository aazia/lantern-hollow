// The view (src/player/view.ts, decisions/2026-12-17-visuals-third-person.md): V cycles high behind (the game's
// default; first person under ?shot), over the shoulder and first person; the boom keeps the camera out of everything solid on a walk past giant stems, your
// body shows over the shoulder only, and the choice is remembered and in ⚙.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };

const state = (page) => page.evaluate(() => ({ ...__h.view(), cam: __h.camera.position.toArray(), P: [__h.P.x, __h.P.y, __h.P.z], yaw: __h.camera.rotation.y }));
/** The nearest solid edge to the camera, from the world's colliders (the boom's own rule: 0.25 m clear). */
const gap = ([x, y, z]) =>
  Math.min(...COLLIDERS.filter((c) => c.kind === 'circle' && !(c.y0 !== undefined && (y < c.y0 || y > c.y1 + 1))).map((c) => Math.hypot(x - c.x, z - c.z) - c.r));

test('V cycles first person (the default under ?shot) → high behind → over the shoulder → first again', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  await page.evaluate(() => __h.set(-7.86, 116, 0, 0.05));
  await step(20);
  let s = await state(page);
  expect(s.view).toBe('first');
  expect(s.boom).toBe(0);
  const settle = async () => {
    for (let i = 0; i < 6; i++) {
      await step(10);
      await page.waitForTimeout(200); // your body loads
    }
    return state(page);
  };
  await page.keyboard.press('KeyV');
  s = await settle();
  expect(s.view).toBe('high');
  expect(s.boom).toBeGreaterThan(5); // about 6 m back and 4.5 m up, looking down
  expect(s.cam[2] - s.P[2]).toBeGreaterThan(4.5); // behind you: yaw 0 looks along −z
  expect(s.cam[1]).toBeGreaterThan(s.P[1] + 4);
  expect(await page.evaluate(() => __h.camera.rotation.x)).toBeLessThan(-0.45);
  expect(s.body).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('lh_view'))).toBe('high');
  await page.keyboard.press('KeyV');
  s = await settle();
  expect(s.view).toBe('third');
  expect(s.boom).toBeGreaterThan(1.8);
  expect(s.cam[2] - s.P[2]).toBeGreaterThan(1.8);
  expect(s.cam[1]).toBeGreaterThan(s.P[1] + 1.2);
  expect(s.body).toBe(true);
  await page.keyboard.press('KeyV');
  await step(5);
  s = await state(page);
  expect(s.view).toBe('first');
  expect(s.boom).toBe(0);
  expect(s.body).toBe(false);
  expect(errors).toEqual([]);
});

test('high behind: a walk round a giant stem never puts the camera inside anything', async ({ page }) => {
  test.setTimeout(180_000);
  const { errors, step } = await openGame(page);
  await page.evaluate(() => __h.view('high'));
  const worst = await page.evaluate(() => {
    let min = Infinity;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      __h.set(-7.35 + Math.cos(a) * 1.6, 104.5 + Math.sin(a) * 1.6, -a, 0.05);
      for (let k = 0; k < 4; k++) __h.step(1 / 60, false);
      const c = __h.camera.position;
      min = Math.min(min, Math.hypot(c.x + 7.35, c.z - 104.5) - 0.8);
    }
    return min;
  });
  expect(worst).toBeGreaterThan(0.2);
  expect(errors).toEqual([]);
});

test('over the shoulder, a walk round a giant stem never puts the camera inside anything', async ({ page }) => {
  test.setTimeout(180_000);
  const { errors, step } = await openGame(page);
  await page.evaluate(() => __h.view('third'));
  // circle the fairy-glade stem (−7.35, 104.5, r 0.8) at 1.6 m, facing along the circle, so the boom swings past it
  const worst = await page.evaluate(() => {
    let min = Infinity, inFirst = 0;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      __h.set(-7.35 + Math.cos(a) * 1.6, 104.5 + Math.sin(a) * 1.6, -a, 0.05);
      for (let k = 0; k < 4; k++) __h.step(1 / 60, false);
      const v = __h.view();
      if (v.boom === 0) inFirst++;
      const c = __h.camera.position;
      min = Math.min(min, Math.hypot(c.x + 7.35, c.z - 104.5) - 0.8);
    }
    return { min, inFirst };
  });
  expect(worst.min).toBeGreaterThan(0.2);
  const s = await state(page);
  expect(gap(s.cam)).toBeGreaterThan(0.2);
  expect(errors).toEqual([]);
});

test('over the shoulder, diving hides your body (it is not left standing at the dive spot)', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  await page.evaluate(() => __h.view('third'));
  await page.evaluate(() => { const z = 100; __h.set(__h.rx(z), z, 0, 0.05); });
  await step(2);
  await page.keyboard.press('ArrowDown');
  await step(41); // the fade: the switch comes 39 steps after the step that starts it
  expect(await page.evaluate(() => __h.mode())).toBe('uw');
  await step(5);
  const s = await state(page);
  expect(s.body).toBe(false);
  expect(s.boom).toBe(0);
  expect(errors).toEqual([]);
});

test('the ⚙ choice and the V key agree', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  await page.evaluate(() => __h.view('third'));
  await step(2);
  await page.click('#setBtn');
  await expect(page.locator('input[name=view][value=third]')).toBeChecked();
  await page.locator('input[name=view][value=first]').check();
  expect((await state(page)).view).toBe('first');
  await page.keyboard.press('KeyV');
  expect((await state(page)).view).toBe('high');
  await expect(page.locator('input[name=view][value=high]')).toBeChecked();
  expect(errors).toEqual([]);
});

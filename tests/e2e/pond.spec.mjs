// The glade pond (src/core/ponds.ts, src/world/ponds.ts; decisions/2026-12-17-visuals-pond-dish.md): you wade in
// through the gap on its north side, down to the dish's floor, and walk back out; its water is drawn.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const P = { x: -13.5, z: 112.5, b: 2.51, floor: 1.04, water: 1.49 };
const me = (page) => page.evaluate(() => ({ x: __h.P.x, y: __h.P.y, z: __h.P.z, ground: __h.H(__h.P.x, __h.P.z), mode: __h.mode() }));

test('wade into the glade pond through its gap, down to the floor, and back out', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  await page.evaluate(([x, z]) => __h.set(x, z, 0, 0), [P.x, P.z + P.b + 1.6]);
  await step(20);
  const start = await me(page);
  expect(start.ground).toBeGreaterThan(P.water);
  // in: yaw 0 walks along −z, through the gap to the middle
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 40; i++) {
    await step(5);
    if ((await me(page)).z < P.z + 0.2) break;
  }
  await page.keyboard.up('ArrowUp');
  await step(10);
  const mid = await me(page);
  expect(mid.z).toBeLessThan(P.z + 1);
  expect(mid.ground).toBeLessThan(P.floor + 0.15);
  expect(mid.mode).toBe('land');
  // out again, the way you came
  await page.evaluate(({ x, z }) => __h.set(x, z, Math.PI, 0), mid);
  await page.keyboard.down('ArrowUp');
  for (let i = 0; i < 40; i++) {
    await step(5);
    if ((await me(page)).z > P.z + P.b + 1.2) break;
  }
  await page.keyboard.up('ArrowUp');
  const out = await me(page);
  expect(out.z).toBeGreaterThan(P.z + P.b + 1);
  expect(out.ground).toBeGreaterThan(P.water);
  // the water is drawn at its level
  const drawn = await page.evaluate(() => {
    const m = __h.scene.getObjectByName('pond:glade-pond');
    return { y: m?.position.y, visible: m?.visible };
  });
  expect(drawn).toEqual({ y: P.water, visible: true });
  expect(errors).toEqual([]);
});

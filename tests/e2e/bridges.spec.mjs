// Bridges (content/world/paths.json, decisions/2026-12-16-visuals-paths.md): walk across the fallen stem from bank to
// bank, the rails keep you on it, and you can swim under the root arch (the rails' height band leaves the river open).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';
import PATHS from '../../content/world/paths.json' with { type: 'json' };

const bridge = (id) => PATHS.bridges.find((b) => b.id === id);
const pose = (page) => page.evaluate(() => ({ x: __h.P.x, y: __h.P.y, z: __h.P.z, mode: __h.mode() }));
/** Hold ↑ for n frames, sampling your pose every 5th. */
async function walk(page, n) {
  await page.waitForTimeout(400); // two ↑ presses close together would be a jump
  await page.keyboard.down('ArrowUp');
  const seen = [];
  for (let i = 0; i < n; i += 5) {
    await page.evaluate(() => { for (let k = 0; k < 5; k++) __h.step(1 / 60, false); });
    seen.push(await pose(page));
  }
  await page.keyboard.up('ArrowUp');
  return seen;
}

test('walk across the fallen stem (B1) from bank to bank, dry, without leaving the deck', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  const b = bridge('b1-stem');
  // on the a bank, a step back from the end, facing along the bridge (+x: yaw −π/2)
  await page.evaluate(([x, z]) => __h.set(x, z, -Math.PI / 2, 0), [b.a[0] - 0.6, b.a[1]]);
  await step(20);
  const seen = await walk(page, 60 * 9);
  const over = seen.filter((p) => p.x > b.a[0] + 1 && p.x < b.b[0] - 1);
  expect(over.length, 'crossed the river').toBeGreaterThan(5);
  for (const p of over) {
    expect(p.y, `on the deck at x ${p.x.toFixed(2)}`).toBeGreaterThan(-0.5); // the river's surface is −0.8
    expect(Math.abs(p.z - b.a[1])).toBeLessThan(b.width / 2 + 0.1);
  }
  expect(seen[seen.length - 1].x, 'reached the far bank').toBeGreaterThan(b.b[0]);
  expect(seen.every((p) => p.mode === 'land')).toBe(true);
  expect(errors).toEqual([]);
});

test('the rails keep you on the deck: walking at the side stops at the edge', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  const b = bridge('b1-stem');
  const mx = (b.a[0] + b.b[0]) / 2;
  // facing −z, across the deck; set() puts you on the riverbed, so drop onto the deck from above
  await page.evaluate(([x, z]) => {
    __h.set(x, z, 0, 0);
    __h.P.y = 3;
  }, [mx, b.a[1]]);
  await step(60);
  expect((await pose(page)).y, 'landed on the deck').toBeGreaterThan(-0.5);
  const seen = await walk(page, 120);
  for (const p of seen) {
    expect(Math.abs(p.z - b.a[1])).toBeLessThan(b.width / 2 + 0.1);
    expect(p.y).toBeGreaterThan(-0.5);
  }
  expect(errors).toEqual([]);
});

test('swim under the root arch (B3): the rails and the deck leave the river open', async ({ page }) => {
  test.setTimeout(120_000);
  const { errors, step } = await openGame(page);
  const b = bridge('b3-root');
  const mx = (b.a[0] + b.b[0]) / 2;
  await page.evaluate(([x, z]) => __h.set(x, z, Math.PI, 0), [mx, b.a[1] - 4]); // in the river, facing +z, under it
  await step(30);
  const seen = await walk(page, 60 * 5);
  expect(seen[seen.length - 1].z, 'passed under the arch').toBeGreaterThan(b.a[1] + 2);
  for (const p of seen) expect(p.y, 'stayed in the water').toBeLessThan(0);
  expect(errors).toEqual([]);
});

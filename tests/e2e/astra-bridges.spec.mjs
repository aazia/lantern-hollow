// The bridges (src/world/bridges.ts): Astra's three load and take the placeholder's place, B2 shows broken in v1 and
// mends on setBridgeState, crossing B1 bank to bank still works on her deck, and ?props=old keeps the placeholder.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const has = (page, n) => page.evaluate((n) => !!__h.scene.getObjectByName(n), n);

test("Astra's bridges stand; B2 broken, then mended; the placeholder goes", async ({ page }) => {
  const { errors, draw } = await openGame(page);
  // loaded before the world was built: there from the first frame
  expect(await page.evaluate(() => __h.bridges())).toEqual([
    { id: 'b1-stem', shows: 'bridge-b1' },
    { id: 'b2-planks', shows: 'bridge-repair-b2-broken' },
    { id: 'b3-root', shows: 'bridge-b3' },
  ]);
  expect(await has(page, 'bridges')).toBe(false);
  // bank A, no turn
  const at = await page.evaluate(() => { const g = __h.scene.getObjectByName('bridge:b2-planks'); return [g.position.x, +g.position.y.toFixed(3), g.position.z, g.rotation.y]; });
  expect(at).toEqual([6.8, -0.428, 76, 0]);
  await page.evaluate(() => __h.setBridgeState('b2-planks', 'mended'));
  expect((await page.evaluate(() => __h.bridges()))[1]).toEqual({ id: 'b2-planks', shows: 'bridge-repair-b2-mended' });
  // levels: 30 m off, the lighter one
  await page.evaluate(() => __h.set(0.5, 108 - 40, 0, 0));
  await draw(2); // levels switch as a frame is drawn
  const lv = await page.evaluate(() => __h.scene.getObjectByName('bridgeModel:bridge-b1').getCurrentLevel());
  expect(lv).toBe(1);
  expect(errors).toEqual([]);
});

test('?props=old keeps the placeholder decks', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(10);
  await page.waitForTimeout(1500);
  await step(2);
  expect(await has(page, 'bridges')).toBe(true);
  expect(await page.evaluate(() => __h.bridges())).toEqual([]);
  expect(errors).toEqual([]);
});

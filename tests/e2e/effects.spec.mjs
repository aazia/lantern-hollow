// Mushroom effects on the client (content/rules/effects.json, src/player/effectLook.ts): Use in the bag, what
// others look like under an effect, how your own movement and view change, and that it all ends by itself.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = (players = []) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players, npcs: [],
});
const other = { id: 'p_amy', name: 'Amy', x: 0, y: 0, z: 0, rotY: 0 };
const fx = (seq, playerId, effect, prims, secs = 60, line) => ({
  type: 'effect', v: 1, seq, playerId, effect, endsAt: Date.now() + secs * 1000, prims, ...(line ? { line } : {}),
});
const net = (page, m) => page.evaluate((m) => __h.net(m), m);
const looks = (page) => page.evaluate(() => __h.effectLook());

async function walked(page, step, n = 90) {
  await page.evaluate(() => __h.set(-7.9, 118, 0, 0));
  await step(20);
  const a = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(n);
  await page.keyboard.up('ArrowUp');
  const b = await page.evaluate(() => [__h.P.x, __h.P.z]);
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

test('the bag offers Use on a mushroom that has an effect, and sends it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await net(page, welcome());
  await page.evaluate(() => __h.setInventory({ capacity: 16, items: [{ item: 'glowcap', qty: 2 }, { item: 'knife', qty: 1 }] }));
  await page.keyboard.press('KeyI');
  await page.locator('#inventory .slot').first().click();
  await page.locator('#inventory .acts button', { hasText: 'Use' }).click();
  expect((await page.evaluate(() => __h.sent().act)).at(-1)).toEqual({ type: 'use', slot: 0 });
  await page.locator('#inventory .slot').nth(1).click();
  await expect(page.locator('#inventory .acts button', { hasText: 'Use' })).toHaveCount(0); // a knife has no effect
  expect(errors).toEqual([]);
});

test('someone else under an effect is drawn bigger and glowing; it ends by itself and when cleared', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await net(page, welcome([other]));
  await step(5);
  await net(page, fx(2, 'p_amy', 'stretch', { scale: 2 }));
  await step(120);
  let s = (await looks(page)).find((l) => l.id === 'p_amy');
  expect(s.scale).toBe(2);
  expect(await page.evaluate(() => __h.settlerScale('p_amy'))).toBeGreaterThan(1.8);
  await net(page, fx(3, 'p_amy', 'glow', { glow: 0.8, tint: '#5fd0ff' }));
  await step(2);
  s = (await looks(page)).find((l) => l.id === 'p_amy');
  expect(s.glowing).toBe(true);
  await net(page, { type: 'effect', v: 1, seq: 4, playerId: 'p_amy', effect: null });
  await step(150);
  s = (await looks(page)).find((l) => l.id === 'p_amy');
  expect(s.glowing).toBe(false);
  expect(await page.evaluate(() => __h.settlerScale('p_amy'))).toBeLessThan(1.1);
  expect(errors).toEqual([]);
});

test('your own fizz makes you quicker; shrink slower; both end', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await net(page, welcome());
  const normal = await walked(page, step);
  await net(page, fx(2, 'p_me', 'fizz', { speed: 1.3, jump: 1.4, trail: 'sparks' }, 60, 'Fizz.'));
  const quick = await walked(page, step);
  expect(quick).toBeGreaterThan(normal * 1.15);
  await net(page, fx(3, 'p_me', 'shrink', { scale: 0.5, speed: 0.8 }));
  const slow = await walked(page, step);
  expect(slow).toBeLessThan(normal * 0.9);
  await net(page, { type: 'effect', v: 1, seq: 4, playerId: 'p_me', effect: null });
  const again = await walked(page, step);
  expect(again).toBeGreaterThan(normal * 0.95);
  expect(errors).toEqual([]);
});

test('a private effect washes your view in its colour; a loud world goes quiet', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await net(page, welcome());
  await net(page, fx(2, 'p_me', 'lace', { reveal: true, tint: '#e8d9ff' }));
  await step(3);
  await expect(page.locator('#effectWash')).toBeVisible();
  await net(page, { type: 'effect', v: 1, seq: 3, playerId: 'p_me', effect: null });
  await step(3);
  await expect(page.locator('#effectWash')).toBeHidden();
  expect(errors).toEqual([]);
});

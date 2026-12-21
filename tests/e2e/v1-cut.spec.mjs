// What v1 leaves out (src/ui/features.ts): the server's `welcome.off` hides the deferred systems' actions and HUD, and
// without `?underwater` nobody dives.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = (over) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [], ...over,
});

test('hunger off: no stomach word; the bag has no Eat; food on you offers no Eat or Cook in A', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate((m) => __h.net(m), welcome({ off: ['hunting', 'cooking', 'hunger', 'spoilage', 'deals'] }));
  await page.evaluate((m) => __h.net(m), { type: 'inventory', v: 1, seq: 2, capacity: 16, items: [{ item: 'roast-meat', qty: 1 }] });
  await page.evaluate((m) => __h.net(m), { type: 'needs', v: 1, seq: 3, hunger: 0.9, stomach: 'starving' });
  await expect(page.locator('#stomach')).toBeHidden();
  await page.keyboard.press('KeyA');
  const listed = await page.locator('#actions button span').allTextContents();
  expect(listed.join()).not.toMatch(/Eat|Cook|Hunt|deal/i);
  expect(errors).toEqual([]);
});

test('no underwater in v1: ↓ in the river crouches and never dives', async ({ page }) => {
  await page.goto('/index.html?shot');
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  const mode = await page.evaluate(() => {
    const step = (n) => { for (let i = 0; i < n; i++) __h.step(1 / 60, false); };
    __h.set(Math.sin(20 * 0.045) * 9 + Math.sin(20 * 0.013 + 1) * 14, 20, 0, 0);
    step(30);
    dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' }));
    step(60);
    return __h.mode();
  });
  expect(mode).toBe('land');
});

test('lanternWalk and gladeVendors off: those goblins and fairies are gone; the rest stay', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const count = () => page.evaluate(() => ({ walk: __h.goblins().filter((g) => g.walk).length, goblins: __h.goblins().length, faes: __h.faes() }));
  const before = await count();
  expect(before.walk).toBeGreaterThan(0);
  expect(before.faes).toContain('vendor');
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate((m) => __h.net(m), welcome({ off: ['lanternWalk', 'gladeVendors'] }));
  const after = await count();
  expect(after.walk).toBe(0);
  expect(after.goblins).toBe(before.goblins - before.walk);
  expect(after.faes).not.toContain('vendor');
  expect(after.faes).not.toContain('cust');
  expect(after.faes).toContain('dance');
  expect(after.faes).toContain('commune');
  await step(120); // nothing trips over what's gone
  expect(errors).toEqual([]);
});

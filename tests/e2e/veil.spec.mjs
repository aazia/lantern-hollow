// The veil lace (content/rules/effects.json "reveal"; src/world/veil.ts): the edges of the view go lacy and hidden
// things show through while it is on you, and both ease away when it ends. Nothing is solid or on the map.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const welcome = { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] };
const fx = (seq, effect, prims, secs = 60) => ({ type: 'effect', v: 1, seq, playerId: 'p_me', effect, endsAt: Date.now() + secs * 1000, prims });
const net = (page, m) => page.evaluate((m) => __h.net(m), m);
const veil = (page) => page.evaluate(() => __h.veil());

test('under the veil the lace and the hidden things show; they ease away when it ends', async ({ page }) => {
  const { errors, step, draw } = await openGame(page);
  await step(1);
  await net(page, welcome);
  await step(5);
  let v = await veil(page);
  expect(v.things).toBeGreaterThanOrEqual(20);
  expect(v.visible, 'nothing shows without the effect').toBe(false);
  expect(v.lace).toBe(0);
  await net(page, fx(2, 'veil', { reveal: true, tint: '#e8d9ff' }));
  await step(240);
  v = await veil(page);
  expect(v.visible).toBe(true);
  expect(v.amount).toBeGreaterThan(0.9);
  expect(v.lace, 'the lace is on unless the player asked for reduced motion').toBeGreaterThan(0.9);
  await draw(2); // and it draws without error
  await net(page, { type: 'effect', v: 1, seq: 3, playerId: 'p_me', effect: null, endsAt: 0, prims: {} });
  await step(600);
  v = await veil(page);
  expect(v.visible).toBe(false);
  expect(v.lace).toBe(0);
  expect(errors).toEqual([]);
});

test('with reduced motion the lace stays off, the hidden things still show', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { errors, step } = await openGame(page);
  await step(1);
  await net(page, welcome);
  await step(5);
  await net(page, fx(2, 'veil', { reveal: true, tint: '#e8d9ff' }));
  await step(240);
  const v = await veil(page);
  expect(v.visible).toBe(true);
  expect(v.lace).toBe(0);
  expect(errors).toEqual([]);
});

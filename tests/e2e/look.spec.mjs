// Where you look (src/player/look.ts, CLAUDE.md §3): drag to look around and ease back; while talking the view frames
// the NPC and the grass around you both bends down (src/render/materials.ts setFlatten); reduced motion snaps.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

/** A pointer move past the window's edge (a real mouse keeps going; Playwright's stops at the edge). */
const farMove = (page, x, y) =>
  page.evaluate(([x, y]) => dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse' })), [x, y]);
const look = (page) => page.evaluate(() => __h.look());
const npc = (x, z) => ({ id: 'hank', name: 'Hank Walden', x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });

/** Hank 2 m ahead and a little to the right, so framing has to turn the view. */
async function meetHank(page, step) {
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await page.evaluate((n) => __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [n] }), npc(me.x + 0.6, me.z - 2));
  await step(60);
}

test('drag with the right button looks around; the pitch stops short of flipping; letting go eases back', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const [yaw0, pitch0] = await page.evaluate(() => [__h.yaw(), __h.pitch()]);
  // near the top of the world, clear of every panel at any window size (CI runs at 480×270)
  const { width: w, height: h } = page.viewportSize();
  const x0 = Math.round(w / 2),
    y0 = Math.round(h * 0.15);
  await page.mouse.move(x0, y0);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(x0 - 100, y0, { steps: 5 });
  expect(await page.evaluate(() => document.body.classList.contains('looking'))).toBe(true);
  let l = await look(page);
  expect(l.dragging).toBe(true);
  expect(l.yaw).toBeCloseTo(0.5, 2); // 100 px left = 0.5 rad
  // the view follows the mouse: far down looks down at your feet, no further; far up looks at the sky, no further
  await farMove(page, x0 - 100, y0 + 2000);
  l = await look(page);
  expect(pitch0 + l.pitch).toBeCloseTo(-1.3, 5);
  await farMove(page, x0 - 100, y0 - 3000);
  l = await look(page);
  expect(pitch0 + l.pitch).toBeCloseTo(1.3, 5);
  await page.mouse.up({ button: 'right' });
  expect(await page.evaluate(() => document.body.classList.contains('looking'))).toBe(false);
  // where you face never changed: walking still goes the old way
  expect(await page.evaluate(() => __h.yaw())).toBe(yaw0);
  await step(120);
  l = await look(page);
  expect(Math.abs(l.yaw)).toBeLessThan(0.01);
  expect(Math.abs(l.pitch)).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});

test('left-drag works on the bare world, never from UI; a drag is not a click-outside', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  // from the Bag button: no look
  const bag = await page.locator('#bagBtn').boundingBox();
  await page.mouse.move(bag.x + 5, bag.y + 5);
  await page.mouse.down();
  await page.mouse.move(bag.x - 60, bag.y - 40, { steps: 5 });
  expect((await look(page)).dragging).toBe(false);
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await step(1);
  // from the world: looks
  await meetHank(page, step);
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk')).toBeVisible();
  const { width: w, height: h } = page.viewportSize();
  const x0 = Math.round(w * 0.15),
    y0 = Math.round(h * 0.12);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + 60, y0 + 10, { steps: 5 });
  expect((await look(page)).dragging).toBe(true);
  await page.mouse.up();
  await expect(page.locator('#npcTalk')).toBeVisible(); // the drag didn't close the talk
  await page.mouse.click(x0, y0);
  await expect(page.locator('#npcTalk')).toBeHidden(); // a plain click still does
});

test('talking frames the NPC with a little zoom and flattens the grass round you both; it all eases back', async ({ page }) => {
  const { errors, step, draw } = await openGame(page);
  await step(1);
  await meetHank(page, step);
  await page.keyboard.press('Space');
  await step(90);
  let l = await look(page);
  expect(l.framing).toBe(true);
  expect(l.yaw).toBeLessThan(-0.15); // turned right toward Hank
  expect(l.zoom).toBeCloseTo(0.85, 2);
  // no card naming whoever is behind Hank
  expect(await page.evaluate(() => document.getElementById('tag').style.opacity)).toBe('0');
  let f = await page.evaluate(() => __h.flatten());
  expect(f.k[0]).toBeGreaterThan(0.95);
  expect(f.k[1]).toBeGreaterThan(0.95);
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  expect(f.points[0]).toBeCloseTo(me[0], 3);
  expect(f.points[3]).toBeCloseTo(me[1] - 2, 1);
  await draw(1); // the flattening shader compiles and draws
  await page.keyboard.press('Escape');
  await step(120);
  l = await look(page);
  expect(Math.abs(l.yaw)).toBeLessThan(0.01);
  expect(l.zoom).toBeCloseTo(1, 2);
  f = await page.evaluate(() => __h.flatten());
  expect(f.k[0]).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});

test('reduced motion: framing and flattening are instant, with no zoom', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { step } = await openGame(page);
  await step(1);
  await meetHank(page, step);
  await page.keyboard.press('Space');
  await step(1);
  const l = await look(page);
  expect(l.yaw).toBeLessThan(-0.15);
  expect(l.zoom).toBe(1);
  expect((await page.evaluate(() => __h.flatten())).k).toEqual([1, 1]);
  await page.keyboard.press('Escape');
  await step(1);
  expect((await look(page)).yaw).toBe(0);
  expect((await page.evaluate(() => __h.flatten())).k).toEqual([0, 0]);
});

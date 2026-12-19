// Fullscreen (F + corner button), the settings panel (cursor size, sparkles) and the cursor effects layer (CLAUDE.md §3).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const fs = (page) => page.evaluate(() => document.fullscreenElement !== null);

test('F and the corner button toggle fullscreen; the choice is remembered; the cursor stays', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await page.keyboard.press('KeyF');
  await expect.poll(() => fs(page)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('lh_fullscreen'))).toBe('1');
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('none');
  await expect(page.locator('#fsBtn')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('KeyF');
  await expect.poll(() => fs(page)).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('lh_fullscreen'))).toBe('0');
  await page.click('#fsBtn');
  await expect.poll(() => fs(page)).toBe(true);
  await page.click('#fsBtn');
  await expect.poll(() => fs(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('F typed in chat does not toggle fullscreen', async ({ page }) => {
  const { step } = await openGame(page);
  await step(2);
  await page.keyboard.press('Enter');
  await page.keyboard.type('f');
  expect(await fs(page)).toBe(false);
});

test('a remembered fullscreen comes back on the first click, not on its own', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lh_fullscreen', '1'));
  // test mode (no live render loop, which is too slow on CI's software WebGL), with the intro card shown again
  const { errors } = await openGame(page);
  await page.evaluate(() => __h.intro());
  expect(await fs(page)).toBe(false); // browsers need a click or key press first
  await page.click('#go');
  await expect.poll(() => fs(page)).toBe(true);
  await expect(page.locator('#fsBtn')).toHaveText('⤡');
  expect(errors).toEqual([]);
});

test('settings: cursor size is applied and remembered; panel closes like the others', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  expect(await page.evaluate(() => document.documentElement.dataset.cursorSize)).toBe('normal');
  await page.click('#setBtn');
  await expect(page.locator('#settings')).toBeVisible();
  await page.locator('#settings input[value="huge"]').check();
  expect(await page.evaluate(() => document.documentElement.dataset.cursorSize)).toBe('huge');
  expect(await page.evaluate(() => localStorage.getItem('lh_cursor_size'))).toBe('huge');
  // after a mouse click the option has no focus, so the arrows walk instead of changing it
  await page.locator('#settings input[value="big"]').click();
  const a = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await page.keyboard.down('ArrowUp'); await step(30); await page.keyboard.up('ArrowUp');
  const b = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(0.3);
  expect(await page.evaluate(() => document.documentElement.dataset.cursorSize)).toBe('big');
  await page.mouse.click(60, 250); // bottom left: outside the panel on any window size
  await expect(page.locator('#settings')).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => window.__ready === 1, null, { timeout: 90000 });
  expect(await page.evaluate(() => document.documentElement.dataset.cursorSize)).toBe('big');
  expect(errors).toEqual([]);
});

test('cursor effects: sparkles follow the mouse and burst on click, never block clicks; off in settings', async ({ page }) => {
  const { errors, step } = await openGame(page, '&q=high');
  await step(2);
  expect(await page.evaluate(() => __h.fx().enabled)).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.getElementById('cursorFx')).pointerEvents)).toBe('none');
  await page.mouse.move(40, 60);
  await page.mouse.move(400, 230, { steps: 20 });
  await page.mouse.down(); await page.mouse.up();
  expect(await page.evaluate(() => __h.fx().motes)).toBeGreaterThan(5);
  // the layer sits on top of everything but a real click still reaches the Quality button
  await page.evaluate(() => { document.getElementById('qual').hidden = false; });
  await page.click('#qual');
  await expect(page.locator('#qual')).toHaveText('Quality: Low');
  await page.click('#setBtn');
  await page.locator('#settings input[name="cursor-fx"]').uncheck();
  expect(await page.evaluate(() => __h.fx())).toEqual({ enabled: false, motes: 0 });
  await page.mouse.move(100, 100, { steps: 10 });
  expect(await page.evaluate(() => __h.fx().motes)).toBe(0);
  expect(errors).toEqual([]);
});

test('cursor effects stay off when the computer asks for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { step } = await openGame(page);
  await step(2);
  await page.mouse.move(40, 60);
  await page.mouse.move(400, 230, { steps: 20 });
  await page.mouse.down(); await page.mouse.up();
  expect(await page.evaluate(() => __h.fx())).toEqual({ enabled: false, motes: 0 });
});

test('the hand-painted cursors: images with hotspots and a system fallback, per size and state', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  const cur = (sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).cursor, sel);
  expect(await cur('canvas')).toMatch(/url\(".*default.*"\) 5 5, default$/);
  expect(await cur('#bagBtn')).toMatch(/url\(".*hover.*"\) 5 5, pointer$/);
  // every image actually loads (a missing file would silently fall back)
  const urls = await page.evaluate(() => ['default', 'hover', 'talk', 'grab', 'busy'].map((s) =>
    getComputedStyle(document.documentElement).getPropertyValue('--cur-' + s).match(/url\("([^"]+)"\)/)?.[1]));
  for (const u of urls) {
    expect(u).toBeTruthy();
    expect((await page.request.get(u)).status()).toBe(200);
  }
  await page.click('#setBtn');
  await page.locator('#settings input[value="huge"]').check();
  // (by the panel, at the edge, it's the 32 px set: src/ui/cursors.ts; tests/e2e/cursor.spec.mjs)
  const { width, height } = page.viewportSize(); // CI's window is small: the middle of whichever it is
  const middle = () => page.mouse.move(width / 2, height / 2);
  await middle();
  expect(await cur('canvas')).toMatch(/url\(".*default.*"\) 10 10, default$/);
  // someone to talk to in front of you: the talk cursor over the forest
  await page.mouse.click(4, 4);
  await page.evaluate(() => {
    const g = __h.people().find((w) => w.kind === 'Goblin');
    const px = g.x + 1.6, pz = g.z;
    __h.set(px, pz, Math.atan2(-(g.x - px), -(g.z - pz)), 0.05);
  });
  await page.mouse.move(width / 2 + 1, height / 2); // away from the edge, where the 32 px set is used
  await step(12);
  expect(await cur('canvas')).toMatch(/url\(".*talk.*"\) \d+ \d+, pointer$/);
  expect(errors).toEqual([]);
});

test('a remembered fullscreen also comes back on the first key press; F itself still just toggles', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('lh_fullscreen', '1'));
  const { step } = await openGame(page);
  await step(1);
  expect(await fs(page)).toBe(false);
  await expect(page.locator('#fsBtn')).toHaveText('⤢');
  await page.keyboard.press('KeyN'); // any key
  await expect.poll(() => fs(page)).toBe(true);
  await page.keyboard.press('KeyF');
  await expect.poll(() => fs(page)).toBe(false);
  // after leaving, the next press doesn't bring it back
  await page.keyboard.press('KeyN');
  await page.waitForTimeout(300);
  expect(await fs(page)).toBe(false);
});

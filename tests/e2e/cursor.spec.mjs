// The painted cursor everywhere (CLAUDE.md §3; Azia's playtest, 17 Dec: "sometimes the custom mouse, sometimes a
// regular one"). Every point of the page, in every state, has a painted cursor (text fields keep their text cursor).
// And Chromium drops any cursor bigger than 32 px that would stick out of the page, so near an edge the set switches
// to its painted 32 px images (src/ui/cursors.ts), and back.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

/** Every element under a 32 px grid whose cursor isn't painted: "selector: cursor". */
const plain = (page) =>
  page.evaluate(() => {
    const bad = new Set();
    for (let y = 4; y < innerHeight; y += 32)
      for (let x = 4; x < innerWidth; x += 32) {
        const e = document.elementFromPoint(x, y);
        if (!e) continue;
        const c = getComputedStyle(e).cursor;
        const text = c === 'text' && e.matches('input:not([type]), input[type=text], input[type=email], textarea');
        if (!c.includes('url(') && !text) bad.add(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''}: ${c}`);
      }
    return [...bad];
  });

test.beforeEach(({ page }) => page.addInitScript(() => localStorage.setItem('lh_notices_seen', '1')));

test('painted everywhere: the world, the map, the bag, settings, privacy, fullscreen', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  expect(await plain(page), 'world').toEqual([]);
  await page.keyboard.press('KeyM');
  expect(await plain(page), 'map').toEqual([]);
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyI');
  expect(await plain(page), 'bag').toEqual([]);
  await page.keyboard.press('KeyI');
  await page.locator('#setBtn').click();
  expect(await plain(page), 'settings').toEqual([]);
  await page.locator('#privacyOpen').click();
  await page.locator('#noticesCard summary').first().click().catch(() => {});
  expect(await plain(page), 'privacy').toEqual([]);
  await page.keyboard.press('Escape');
  await page.locator('#noticesCard button', { hasText: 'Close' }).click().catch(() => {});
  await page.keyboard.press('KeyF');
  await step(2);
  expect(await plain(page), 'fullscreen').toEqual([]);
  expect(errors).toEqual([]);
});

test('painted in settler creation', async ({ page }) => {
  const { errors } = await openGame(page, '&create');
  await expect(page.locator('#creation')).toBeVisible();
  expect(await plain(page), 'creation').toEqual([]);
  expect(errors).toEqual([]);
});

test('near an edge the 32 px painted set, so the browser never falls back to its own; back to the chosen size inside', async ({ page }) => {
  await openGame(page);
  // the default cursor image's width, px (small images are inlined as data URLs, so measured, not named)
  const cur = () =>
    page.evaluate(async () => {
      const v = getComputedStyle(document.documentElement).getPropertyValue('--cur-default');
      const u = /url\("?([^")]+)"?\)/.exec(v)?.[1];
      if (!u) return 0;
      const i = new Image();
      i.src = u;
      await i.decode();
      return i.naturalWidth;
    });
  const { width, height } = page.viewportSize();
  await page.mouse.move(width / 2, height / 2);
  expect(await cur()).toBe(64);
  for (const [x, y] of [[width - 20, height / 2], [width / 2, height - 20], [width - 10, 10]]) {
    await page.mouse.move(x, y);
    expect(await page.evaluate(() => __h.cursorEdge().atEdge), `${x},${y}`).toBe(true);
    expect(await cur()).toBe(32);
    await page.mouse.move(width / 2, height / 2);
    expect(await cur()).toBe(64);
  }
  // a bigger chosen size reaches the edge sooner, and comes back as itself
  await page.evaluate(() => document.querySelector('#setBtn').click());
  await page.locator('input[name="cursor-size"][value="huge"]').check();
  await page.keyboard.press('Escape');
  await page.mouse.move(width - 100, height / 2);
  expect(await cur()).toBe(32);
  await page.mouse.move(width / 2, height / 2);
  expect(await cur()).toBe(128);
});

// Three lives (src/ui/lives.ts; survival.md §16.6): lanterns by the stomach, lit for lives left, only for you.
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const welcome = (extra) => ({
  type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [], ...extra,
});
const ghost = (extra) => ({ type: 'ghost', v: 1, seq: 0, state: 'ghost', diedAt: Date.now() - 3 * 86_400_000, msLeft: 2 * 86_400_000, ...extra });
const lives = (page) => page.evaluate(() => __h.lives());

test('three lit; a death puts one out (once); the ghost keeps them with its days line; between lives, none', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  expect((await lives(page)).shown).toBe(false); // solo: nothing
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome({ you: { canWhisper: true, lives: { left: 3, of: 3 } } }));
  expect(await lives(page)).toEqual({ shown: true, lit: 3, dark: 0, going: 0, label: 'Lanterns: 3 of 3 still lit' });
  await expect(page.locator('#lives')).toHaveAttribute('title', 'Lanterns: 3 of 3 still lit');
  await expect(page.locator('#lives')).not.toContainText(/\d/); // no number on screen
  // a death nobody saved you from: one goes out, with its fade
  await feed(page, ghost({ livesLeft: 2 }));
  expect(await lives(page)).toMatchObject({ lit: 2, dark: 1, going: 1, label: 'Lanterns: 2 of 3 still lit' });
  expect((await page.evaluate(() => __h.ghost())).line).toMatch(/days?/); // the ghost's clock is there too
  // the ghost's progress repeats livesLeft: nothing changes, the fade isn't restarted
  await feed(page, ghost({ livesLeft: 2, progress: 0.4 }));
  expect(await lives(page)).toMatchObject({ lit: 2, dark: 1, going: 1 });
  // back in your body: still two
  await feed(page, { type: 'ghost', v: 1, seq: 0, state: 'returned' });
  expect(await lives(page)).toMatchObject({ shown: true, lit: 2, dark: 1 });
  // final death: gone; between lives, still gone; the new person has three
  await feed(page, { type: 'ghost', v: 1, seq: 0, state: 'final' });
  expect((await lives(page)).shown).toBe(false);
  await feed(page, welcome({ between: true, you: { canWhisper: true, lives: { left: 0, of: 3 } } }));
  expect((await lives(page)).shown).toBe(false);
  await feed(page, welcome({ you: { canWhisper: true, lives: { left: 3, of: 3 } } }));
  expect(await lives(page)).toMatchObject({ shown: true, lit: 3, dark: 0, going: 0 });
  expect(errors).toEqual([]);
});

test('a server that sends no lives shows none; the row sits clear of the stomach and the chat', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome({ you: { canWhisper: false } }));
  expect((await lives(page)).shown).toBe(false);
  await feed(page, welcome({ you: { canWhisper: false, lives: { left: 1, of: 3 } } }));
  await feed(page, { type: 'needs', v: 1, seq: 0, hunger: 0.5, stomach: 'hungry' });
  const box = async (sel) => page.locator(sel).boundingBox();
  const l = await box('#lives'), s = await box('#stomach');
  expect(l).not.toBeNull();
  expect(s).not.toBeNull();
  expect(l.y + l.height).toBeLessThanOrEqual(s.y); // above the stomach chip, not on it
  const vp = page.viewportSize();
  expect(l.x).toBeGreaterThanOrEqual(0);
  expect(l.y + l.height).toBeLessThanOrEqual(vp.height);
  expect(errors).toEqual([]);
});

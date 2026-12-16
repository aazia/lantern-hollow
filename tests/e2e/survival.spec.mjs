// Survival on screen (survival.md §16.3–16.5): the stomach in words and body cues, never a number; notes for what
// happened; the bag's Eat and Drop ask the server. __h.net feeds what the server would send.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const needs = (hunger, stomach) => ({ type: 'needs', v: 1, seq: 5, hunger, stomach });
const surv = (events, over = {}) => ({ type: 'survival', v: 1, seq: 6, events, ...over });
const feed = (page, m) => page.evaluate((m) => __h.net(m), m);

/** Walk forward on flat open ground for n frames; how far did you get? */
async function walked(page, step, n = 120) {
  await page.evaluate(() => __h.set(-7.9, 118, 0, 0));
  await step(20);
  const a = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(n);
  await page.keyboard.up('ArrowUp');
  const b = await page.evaluate(() => [__h.P.x, __h.P.z]);
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

test('hunger shows as words and a body, never a number; you walk slower when starving', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const fed = await walked(page, step);
  await feed(page, needs(80, 'fed'));
  expect(await page.evaluate(() => __h.survival())).toMatchObject({ stomach: 'fed', chip: null, cue: 0 });
  await feed(page, needs(25, 'hungry'));
  let s = await page.evaluate(() => __h.survival());
  expect(s.chip).toBe('Hungry');
  expect(s.cue).toBeGreaterThan(0);
  await feed(page, needs(3, 'starving'));
  s = await page.evaluate(() => __h.survival());
  expect(s.chip).toBe('Starving: eat soon');
  expect(s.cue).toBeGreaterThan(0.85);
  await page.waitForTimeout(400);
  await page.keyboard.press('Space'); // let any pending double-tap window lapse
  const starving = await walked(page, step);
  expect(starving / fed).toBeGreaterThan(0.55);
  expect(starving / fed).toBeLessThan(0.7);
  // no number anywhere a player can read
  expect(await page.locator('#stomach').innerText()).not.toMatch(/\d/);
  expect(errors).toEqual([]);
});

test('what happened shows as short notes: a gift from Hank (with a chime), a meal, a find, a full bag, coming back', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const { x, z } = await page.evaluate(() => __h.P);
  await feed(page, {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
    npcs: [{ id: 'hank', name: 'Hank Walden', x: x + 2, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }],
  });
  await feed(page, surv([{ kind: 'gift', item: 'knife' }], { from: 'hank' }));
  await feed(page, surv([{ kind: 'ate', item: 'glowcap', gained: 10, ill: false, band: 'fed' }]));
  await feed(page, surv([{ kind: 'ate', item: 'bittercap', gained: 2, ill: true, band: 'peckish' }]));
  await feed(page, surv([{ kind: 'found', items: [{ item: 'duskberry', qty: 3 }] }]));
  await feed(page, surv([{ kind: 'full', items: [{ item: 'glowcap', qty: 1 }] }, { kind: 'xp', skill: 'forage', xp: 3, level: 1, levelUp: false }]));
  expect((await page.evaluate(() => __h.survival())).notes).toEqual([
    'You eat the glowcap.',
    'You eat the bittercap. It sits badly in your stomach.',
    'Found: duskberries (3).',
    'No room in your bag: glowcap.',
  ]); // four at most: the gift note was first and has scrolled off
  await feed(page, needs(10, 'starving'));
  await feed(page, surv([], { awayMs: 2 * 86400_000 }));
  expect((await page.evaluate(() => __h.survival())).notes.at(-1)).toBe("You were away 2 days. You're starving: eat soon.");
  expect(errors).toEqual([]);
});

test('the gift note names the NPC', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const { x, z } = await page.evaluate(() => __h.P);
  await feed(page, {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
    npcs: [{ id: 'hank', name: 'Hank Walden', x: x + 2, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }],
  });
  await feed(page, surv([{ kind: 'gift', item: 'knife' }], { from: 'hank' }));
  expect((await page.evaluate(() => __h.survival())).notes).toEqual(['Hank Walden gives you the knife.']);
  expect(errors).toEqual([]);
});

test("the bag's Eat and Drop ask the server; solo the bag only shows", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await feed(page, { type: 'inventory', v: 1, seq: 2, capacity: 16, items: [{ item: 'knife', qty: 1 }, { item: 'glowcap', qty: 4, madeAt: Date.now() }] });
  await page.keyboard.press('KeyI');
  await page.locator('#inventory .slot[data-item="glowcap"]').hover();
  await expect(page.locator('#inventory .detail b')).toHaveText('Glowcap');
  await expect(page.locator('#inventory .acts')).toHaveCount(0); // solo: nothing to ask
  await page.keyboard.press('KeyI');
  await page.evaluate(() => __h.fakeOnline());
  await page.keyboard.press('KeyI');
  await page.locator('#inventory .slot[data-item="glowcap"]').hover();
  await page.locator('#inventory .acts button', { hasText: 'Eat' }).click();
  await page.locator('#inventory .acts button', { hasText: 'Drop' }).click();
  await page.locator('#inventory .slot[data-item="knife"]').hover();
  await expect(page.locator('#inventory .acts button')).toHaveCount(0); // the knife: not food, not droppable
  expect((await page.evaluate(() => __h.sent())).act).toEqual([
    { type: 'eat', slot: 1 },
    { type: 'drop', slot: 1, qty: 1 },
  ]);
  // a refusal reads plainly, as text
  await feed(page, { type: 'error', v: 1, seq: 7, code: 'act_refused', replyTo: 'act1', reason: 'not at your <b>tent</b>' });
  expect((await page.evaluate(() => __h.survival())).notes.at(-1)).toBe('Not at your <b>tent</b>.');
  expect(errors).toEqual([]);
});

test('A → Eat offers what is going stale first; rotten food is never offered; solo there is no Eat', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const H = 3600_000;
  const bag = (items) => feed(page, { type: 'inventory', v: 1, seq: 2, capacity: 16, items });
  const menu = () => page.locator('#actions button span').allTextContents();
  await bag([{ item: 'stew', qty: 1, madeAt: Date.now() }]);
  await page.keyboard.press('KeyA');
  expect(await menu()).toEqual([]); // solo: nobody to ask
  await page.keyboard.press('KeyA');
  await page.evaluate(() => __h.fakeOnline());
  await bag([
    { item: 'stew', qty: 1, madeAt: Date.now() - 60 * H }, // rotten
    { item: 'glowcap', qty: 2, madeAt: Date.now() }, // fresh, a small meal
    { item: 'lanterngill', qty: 1, madeAt: Date.now() }, // fresh, a bigger meal
    { item: 'duskberry', qty: 3, madeAt: Date.now() - 30 * H }, // stale: eat it first
  ]);
  await page.keyboard.press('KeyA');
  expect(await menu()).toEqual(['Eat the duskberries']);
  await page.keyboard.press('Digit1');
  await bag([
    { item: 'stew', qty: 1, madeAt: Date.now() - 60 * H },
    { item: 'glowcap', qty: 2, madeAt: Date.now() },
    { item: 'lanterngill', qty: 1, madeAt: Date.now() },
  ]);
  await page.keyboard.press('KeyA');
  expect(await menu()).toEqual(['Eat the lanterngill']); // then the biggest fresh meal
  await page.keyboard.press('Digit1');
  expect((await page.evaluate(() => __h.sent())).act).toEqual([
    { type: 'eat', slot: 3 },
    { type: 'eat', slot: 2 },
  ]);
  await bag([{ item: 'stew', qty: 1, madeAt: Date.now() - 60 * H }, { item: 'knife', qty: 1 }]);
  await page.keyboard.press('KeyA');
  expect(await menu()).toEqual([]); // only rotten food: nothing offered
  expect(errors).toEqual([]);
});

// The first session's card, what the frog and Simone say, the clock and minimap, and A → Offer / Take mushrooms
// together (shared/lessons.ts, src/ui/lesson.ts, src/ui/clock.ts), without a server: __h.net feeds what it would send.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const env = (seq) => ({ v: 1, seq });
const welcome = (npcs = []) => ({
  type: 'welcome', ...env(1), playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs,
});
const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
const lesson = (seq, over) => ({
  type: 'lesson', ...env(seq),
  lesson: { step: 'move', title: 'Try moving!', line: 'Walk with {key:up}.', ticks: [], ...over },
});
const net = (page, m) => page.evaluate((m) => __h.net(m), m);
const sent = (page) => page.evaluate(() => __h.sent().lesson);

async function start(page) {
  const g = await openGame(page);
  await g.step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() => (document.getElementById('go').click(), 0));
  return g;
}

test('the objective card: title, bold and key caps, ticks, a count, and ✕ leaves the lessons', async ({ page }) => {
  const { errors, step } = await start(page);
  await net(page, welcome());
  await net(page, lesson(2, {
    line: 'Find **Simone** with {key:M}.',
    ticks: [{ id: 'forward', done: true }, { id: 'left', done: false }, { id: 'right', done: false }],
    count: { n: 1, of: 3 },
  }));
  await step(2);
  const card = page.locator('#lessonCard');
  await expect(card).toBeVisible();
  await expect(card.locator('h2')).toHaveText('Try moving!');
  await expect(card.locator('p b')).toHaveText('Simone');
  await expect(card.locator('p kbd')).toHaveText('M');
  await expect(card.locator('li[data-done="true"]')).toHaveCount(1);
  await expect(card.locator('.lesson-count')).toHaveText('1 / 3');
  await card.locator('.lesson-skip').click();
  await expect(card).toBeHidden();
  expect(await sent(page)).toContainEqual({ op: 'skip' });
  await net(page, lesson(3, { step: 'view', title: 'A different perspective' }));
  await expect(card).toBeVisible();
  await net(page, { type: 'lesson', ...env(4), lesson: null });
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test('what the frog says shows once per sayId; markup in it is text, never HTML', async ({ page }) => {
  const { errors, step } = await start(page);
  await net(page, welcome());
  const say = { sayId: 'frog-move', speaker: 'frog', lines: ['Oh, good. Hold **Shift** to run.', '<img src=x onerror=alert(1)>'] };
  await net(page, lesson(2, { say }));
  await step(2);
  const card = page.locator('#sayCard');
  await expect(card).toBeVisible();
  await expect(card.locator('b').first()).toHaveText('Frog');
  await expect(card.locator('img')).toHaveCount(0);
  await expect(card).toContainText('<img src=x');
  await card.locator('.say-close').click();
  await expect(card).toBeHidden();
  await net(page, lesson(3, { say })); // resent on join and on every change: not again
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test('the farewell stays until it is closed, then the server hears dialogueClosed', async ({ page }) => {
  const { step } = await start(page);
  await net(page, welcome());
  await net(page, lesson(2, { step: 'farewell', say: { sayId: 'frog-farewell', speaker: 'frog', lines: ['You know where I am.'] } }));
  await step(2);
  await expect(page.locator('#sayCard')).toBeVisible();
  expect(await page.evaluate(() => __h.frogHops())).toBe(0);
  await page.locator('.say-close').click();
  expect(await sent(page)).toContainEqual({ op: 'report', step: 'farewell', what: 'dialogueClosed' });
  // the frog hops home, and nothing else marks the end: no banner, no note, no card (the frog's brief)
  expect(await page.evaluate(() => __h.frogHops())).toBe(1);
  await step(2);
  await expect(page.locator('#sayCard')).toBeHidden();
  expect(await page.locator('#notes p').count()).toBe(0);
  await expect(page.locator('#fade')).not.toHaveClass(/on/);
});

test('V, M and I are reported on the lesson step; nothing is sent once the lessons are over', async ({ page }) => {
  const { step } = await start(page);
  await net(page, welcome());
  await net(page, lesson(2, { step: 'view' }));
  await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyM');
  await step(2);
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyI');
  await page.keyboard.press('KeyI');
  const got = await sent(page);
  const whats = got.filter((m) => m.op === 'report').map((m) => m.what);
  expect(whats).toEqual(['view', 'mapOpened', 'mapClosed', 'bagOpened', 'bagClosed']);
  expect(got.every((m) => m.step === 'view')).toBe(true);
  await net(page, { type: 'lesson', ...env(3), lesson: null });
  await page.keyboard.press('KeyV');
  expect((await sent(page)).length).toBe(got.length);
});

test('the clock shows New York time with a sun by day and a moon by night; the minimap marks what the lesson points at', async ({ page }) => {
  const { errors, step } = await start(page);
  await net(page, welcome([npc('simone', 'Simone de Bouquet', 0, 120)]));
  await net(page, lesson(2, { step: 'findSimone', title: 'Introductions', line: 'Find **Simone**.', marker: { npc: 'simone' } }));
  await step(30);
  await expect(page.locator('#clock')).toBeVisible();
  await expect(page.locator('#minimap')).toBeVisible();
  const s = await page.evaluate(() => __h.clock());
  expect(s.time).toMatch(/^\d{1,2}:\d{2} (AM|PM)$/);
  expect(s.part === 'day' || s.part === 'night').toBe(true);
  expect(s.targets).toEqual(['Simone de Bouquet']); // she is far off the minimap: kept on its rim
  await page.locator('#minimap').click();
  expect((await page.evaluate(() => __h.map())).open).toBe(true);
  expect(errors).toEqual([]);
});

test('A → Offer when someone near you asked for what you carry; A → Take mushrooms together when it is open', async ({ page }) => {
  const { errors, step } = await start(page);
  const me = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await net(page, welcome([npc('simone', 'Simone de Bouquet', me.x, me.z - 2)]));
  await step(60);
  await page.evaluate(() => __h.setInventory({ capacity: 16, items: [{ item: 'glowcap', qty: 1 }] }));
  await net(page, { type: 'requests', ...env(3), open: [{ npcId: 'simone', item: 'glowcap', qty: 1 }], together: [] });
  await page.keyboard.press('KeyA');
  await step(2);
  const offer = page.locator('#actions button').filter({ hasText: /Offer .* to Simone/ });
  await expect(offer).toHaveCount(1);
  await offer.click();
  expect(await sent(page)).toContainEqual({ op: 'offer', npcId: 'simone', item: 'glowcap' });
  await page.keyboard.press('Escape');
  await net(page, { type: 'requests', ...env(4), open: [], together: ['simone'] });
  await page.keyboard.press('KeyA');
  await step(2);
  await page.locator('#actions button').filter({ hasText: /Take mushrooms together/ }).click();
  expect(await sent(page)).toContainEqual({ op: 'together', npcId: 'simone' });
  // too far away: neither is offered
  await page.evaluate(() => __h.set(__h.P.x + 30, __h.P.z, 0, 0));
  await step(2);
  await page.keyboard.press('KeyA');
  await step(2);
  await expect(page.locator('#actions button').filter({ hasText: /Take mushrooms|Offer/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the pair step shows the count from 0 / 2, and the maps never show individual mushrooms', async ({ page }) => {
  const { errors, step } = await start(page);
  await net(page, welcome());
  await net(page, {
    type: 'fungi', ...env(2),
    spots: [{ id: 'lesson-pair-1', species: 'lacepipe', at: { x: 3, z: 3 }, label: 'a small glowing blue mushroom', caps: 2 }],
  });
  await net(page, lesson(3, { step: 'pair', title: 'Find two', line: 'Two lacepipes.', count: { n: 0, of: 2 } }));
  await step(2);
  await expect(page.locator('#lessonCard .lesson-count')).toHaveText('0 / 2');
  // the whole map and the minimap name places, people, tents, bridges; not what grows or what is hidden
  await page.keyboard.press('KeyM');
  const m = await page.evaluate(() => __h.map());
  expect(m.open).toBe(true);
  const kinds = new Set([...m.marks, ...m.things].map((x) => x.kind));
  for (const k of kinds) expect(['npc', 'player', 'tent', 'memorial', 'npc-tent', 'bridge', 'bridge broken', 'cave']).toContain(k);
  // the fallen mushroom stem is a bridge by that name; a find would be named by what it looks like
  expect(JSON.stringify([m.marks, m.things])).not.toMatch(/glowing blue|lacepipe|lesson-pair/i);
  await page.keyboard.press('KeyM');
  expect(errors).toEqual([]);
});

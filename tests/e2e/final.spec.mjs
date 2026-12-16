// Final death (survival.md §16.6, backend1's PR C), without a server: __h.net feeds what the server would send (parsed
// by the real schema) and __h.fakeOnline records what the game would send. The words are characters'
// (content/cast/near-death/words.json `final`); text stays text (§15).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const DAY = 86_400_000;
const welcome = (over = {}) => ({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [], ...over });
const finalMsg = { type: 'ghost', v: 1, seq: 0, state: 'final', name: 'Mira', diedAt: Date.now() - DAY, at: { x: 3, z: 40 } };
const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const fin = (page) => page.evaluate(() => __h.final());
const sentRebirths = async (page) => (await page.evaluate(() => __h.sent())).rebirth;

async function setup(page) {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome());
  await feed(page, { type: 'ghost', v: 1, seq: 0, state: 'ghost', diedAt: Date.now() - 4 * DAY, msLeft: 1000 });
  return { errors, step };
}

const cstep = async (page) => (await page.evaluate(() => __h.creation.state())).step;
/** Creation: skip to the name (step 9; the rail is hidden in small windows, like CI's), then Enter the hollow. */
async function enter(page, name) {
  while ((await cstep(page)) < 9) await page.click('#creation .nav .skip');
  await page.fill('#creation .field input >> nth=0', name);
  await page.click('#creation .nav .next');
  await page.click('#creation .nav .enter');
}

test('the last card: its words, the ghost gone, nothing else works, and it stays until Begin again', async ({ page }) => {
  const { errors, step } = await setup(page);
  await feed(page, finalMsg);
  await step(1);
  const s = await fin(page);
  expect(s.between).toBe(true);
  expect(s.card).toEqual(['This life is over.', 'Everyone here will remember you. Where you fell, a tree will begin to grow.', 'Begin again']);
  expect((await page.evaluate(() => __h.ghost())).ghost).toBe(false);
  expect(await page.evaluate(() => window.__h.ghostLook())).toMatchObject({ on: false });
  // no walking, no actions; clicks and keys don't dismiss it
  const before = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('KeyA');
  await page.mouse.click(10, 10);
  expect(await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }))).toEqual(before);
  await expect(page.locator('#actions')).toBeHidden();
  expect((await fin(page)).card).not.toBeNull();
  // the cursor stays visible over the card (CLAUDE.md §3)
  expect(await page.locator('#finalCard').evaluate((e) => getComputedStyle(e).cursor)).not.toBe('none');
  expect(errors).toEqual([]);
});

test('Begin again: creation, then rebirth; a taken name reopens it with the reason; reborn and a fresh welcome is the new person', async ({ page }) => {
  const { errors, step } = await setup(page);
  await feed(page, finalMsg);
  await page.click('#finalCard .begin');
  expect(await page.evaluate(() => __h.creation.state().open)).toBe(true);
  await enter(page, 'Juniper');
  const r1 = await sentRebirths(page);
  expect(r1).toHaveLength(1);
  expect(r1[0]).toMatchObject({ name: 'Juniper', driftedFrom: '', leavingBehind: '' });
  // waiting: the card again, its button off
  expect((await fin(page)).waiting).toBe(true);
  await expect(page.locator('#finalCard .begin')).toBeDisabled();
  // someone living has that name: back into creation, on its last step, with the reason and a way to the name
  await feed(page, { type: 'error', v: 1, seq: 0, code: 'rebirth_refused', replyTo: 'rebirth1', reason: 'name_taken' });
  expect(await page.evaluate(() => __h.creation.state())).toMatchObject({ open: true, step: 10 });
  await expect(page.locator('#creation .problems li')).toContainText('already goes by that name');
  await page.click('#creation .problems .fix');
  await page.fill('#creation .field input >> nth=0', 'Bramble');
  await page.click('#creation .nav .next');
  await page.click('#creation .nav .enter');
  expect((await sentRebirths(page)).at(-1)).toMatchObject({ name: 'Bramble' });
  // made: reborn, the socket closes (4004) and the new person arrives with a fresh welcome
  await feed(page, { type: 'reborn', v: 1, seq: 0, replyTo: 'rebirth2', playerId: 'p_new' });
  await feed(page, welcome({ playerId: 'p_new' }));
  await step(1);
  expect(await fin(page)).toMatchObject({ between: false, card: null, waiting: false });
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  // at the arrival bank, and walking again
  const a = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }))).not.toEqual(a);
  expect(errors).toEqual([]);
});

test('arriving between lives lands on the card again; memorial trees are on the map with their names, as text', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome({ between: true }));
  await feed(page, finalMsg);
  expect((await fin(page)).card?.[0]).toBe('This life is over.');
  // a new life, then the trees
  await page.click('#finalCard .begin');
  await enter(page, 'Juniper');
  await feed(page, { type: 'reborn', v: 1, seq: 0, replyTo: 'rebirth1', playerId: 'p_new' });
  await feed(page, welcome({ playerId: 'p_new' }));
  await feed(page, {
    type: 'memorials',
    v: 1,
    seq: 0,
    memorials: [
      { id: 'm1', name: 'Mira', x: 3, z: 40, diedAt: Date.now() - DAY, growth: 0.1 },
      { id: 'm2', name: '<b>Old Tom</b>', x: -6, z: 20, diedAt: Date.now() - 9 * DAY, growth: 0.4 },
    ],
  });
  await step(1);
  await page.keyboard.press('KeyM');
  await step(20);
  const marks = (await page.evaluate(() => __h.map())).marks.filter((m) => m.kind === 'memorial');
  expect(marks.map((m) => m.name).sort()).toEqual(["<b>Old Tom</b>'s tree", "Mira's tree"]);
  await expect(page.locator('#map .map-mark.memorial b')).toHaveCount(0);
  expect(errors).toEqual([]);
});

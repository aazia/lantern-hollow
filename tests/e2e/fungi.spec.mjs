// Mushrooms in the game (docs/design/drafts/mushrooms.md; backend2's #306), without a server: spots drawn from
// `fungi`, A → Pick, an unnamed mushroom shown only as what it looks like (never its name), Hank asked "what is
// this?", and the cause of death on the ghost card. Positions are fixtures until visuals' spots land.
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const WORDS = JSON.parse(readFileSync(new URL('../../content/cast/near-death/words.json', import.meta.url), 'utf8'));

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const menu = (page) => page.locator('#actions button span:first-of-type').allTextContents();
const LOOKS = 'a teal mushroom with white warts';
const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });

/** Online, standing still facing -z; returns where you are. */
async function setUp(page, step) {
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  return page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
}
const bag = (labels) => ({
  type: 'inventory', v: 1, seq: 0, capacity: 16,
  items: [{ item: 'bluewart', qty: 1, madeAt: Date.now() }],
  ...(labels && { labels }),
});

test('a patch picked bare (caps 0, backend2\'s #357): no Pick and no glowing cap; caps back, Pick back', async ({ page }) => {
  const { errors, step } = await openGame(page);
  const me = await setUp(page, step);
  const spot = (caps) => ({ id: 'bw-1', species: 'bluewart', at: { x: me.x + 1, z: me.z }, label: LOOKS, caps });
  await feed(page, { type: 'fungi', v: 1, seq: 0, spots: [spot(0)] });
  expect(await page.evaluate(() => __h.fungi())).toEqual([{ id: 'bw-1', label: LOOKS, drawn: false }]);
  await page.keyboard.press('KeyA');
  expect((await menu(page)).some((t) => t.startsWith('Pick'))).toBe(false);
  await page.keyboard.press('KeyA');
  await feed(page, { type: 'fungi', v: 1, seq: 0, spots: [spot(2)] });
  expect(await page.evaluate(() => __h.fungi())).toEqual([{ id: 'bw-1', label: LOOKS, drawn: true }]);
  await page.keyboard.press('KeyA');
  expect(await menu(page)).toContain(`Pick ${LOOKS}`);
  await page.keyboard.press('KeyA');
  // picked bare again: the cap placeholder goes
  await feed(page, { type: 'fungi', v: 1, seq: 0, spots: [spot(0)] });
  expect(await page.evaluate(() => __h.fungi())).toEqual([{ id: 'bw-1', label: LOOKS, drawn: false }]);
  expect(errors).toEqual([]);
});

test('spots are drawn; within reach A offers Pick <what it looks like> and sends the spot; out of reach, nothing', async ({ page }) => {
  const { errors, step } = await openGame(page);
  const me = await setUp(page, step);
  await feed(page, {
    type: 'fungi', v: 1, seq: 0,
    spots: [
      { id: 'bw-1', species: 'bluewart', at: { x: me.x + 1, z: me.z }, label: LOOKS },
      { id: 'gc-1', species: 'glowcap', at: { x: me.x + 40, z: me.z }, label: 'Glowcap', hunch: 'safe' },
    ],
  });
  expect(await page.evaluate(() => __h.fungi())).toEqual([
    { id: 'bw-1', label: LOOKS, drawn: true },
    { id: 'gc-1', label: 'Glowcap', drawn: true },
  ]);
  await page.keyboard.press('KeyA');
  expect(await menu(page)).toContain(`Pick ${LOOKS}`);
  await page.locator('#actions button', { hasText: `Pick ${LOOKS}` }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'pick', spotId: 'bw-1' }]);
  // a named one, with a hunch: "the glowcap", and the hint says what you remember
  await page.evaluate(({ x, z }) => __h.set(x + 39.5, z, 0, 0), me);
  await page.keyboard.press('KeyA');
  expect(await menu(page)).toContain('Pick the glowcap');
  await expect(page.locator('#actions')).toContainText('You ate one of these once and were fine');
  await page.keyboard.press('KeyA');
  // far from both: no Pick
  await page.evaluate(({ x, z }) => __h.set(x + 20, z, 0, 0), me);
  await page.keyboard.press('KeyA');
  expect((await menu(page)).some((t) => t.startsWith('Pick'))).toBe(false);
  await page.keyboard.press('KeyA');
  // the list is whole each time: a spot that's gone is taken away
  await feed(page, { type: 'fungi', v: 1, seq: 0, spots: [] });
  expect(await page.evaluate(() => __h.fungi())).toEqual([]);
  expect(errors).toEqual([]);
});

test("an unnamed mushroom is only what it looks like: in the bag, the A menu and the notes; never its name", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await setUp(page, step);
  await feed(page, bag({ bluewart: { label: LOOKS, hunch: 'unsafe' } }));
  await page.keyboard.press('KeyI');
  const cell = page.locator('#inventory .slot[data-item="bluewart"]');
  await expect(cell).toHaveAttribute('aria-label', LOOKS);
  await cell.hover();
  await expect(page.locator('#inventory')).toContainText(LOOKS);
  await expect(page.locator('#inventory')).toContainText("You don't know what this is. The last one you ate made you ill. Hank might.");
  await page.keyboard.press('KeyI');
  await page.keyboard.press('KeyA');
  expect(await menu(page)).toContain(`Eat ${LOOKS}`);
  await page.keyboard.press('KeyA');
  await feed(page, { type: 'survival', v: 1, seq: 0, events: [{ kind: 'ate', item: 'bluewart', gained: 5, ill: true, band: 'fed' }] });
  await feed(page, { type: 'survival', v: 1, seq: 0, events: [{ kind: 'stung', item: 'bluewart' }] });
  const notes = (await page.evaluate(() => __h.survival())).notes.join(' | ');
  expect(notes).toContain(`You eat ${LOOKS}. It sits badly in your stomach.`);
  expect(notes).toContain(`It stings! A teal mushroom with white warts bit your bare hands.`);
  // nowhere on the page
  expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/bluewart/i);
  // once Hank has named it (no label), the real name
  await feed(page, bag());
  await page.keyboard.press('KeyA');
  expect(await menu(page)).toContain('Eat the bluewart');
  expect(errors).toEqual([]);
});

test('"Ask what this is" with Hank, only while you carry a mushroom; he answers in the talk box; a refusal stays there', async ({ page }) => {
  const { errors, step } = await openGame(page);
  const me = await setUp(page, step);
  await feed(page, {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
    npcs: [npc('hank', 'Hank Walden', me.x, me.z - 2)],
  });
  await step(90);
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk')).toBeVisible();
  await expect(page.locator('#npcTalk .ask-open')).toBeHidden(); // nothing to show him yet
  await feed(page, bag({ bluewart: { label: LOOKS } }));
  await expect(page.locator('#npcTalk .ask-open')).toBeVisible();
  await page.locator('#npcTalk .ask-open').click();
  await page.locator('#npcTalk .ask-list button', { hasText: LOOKS }).click();
  expect((await page.evaluate(() => __h.sent())).ask).toEqual(['bluewart']);
  await expect(page.locator('#npcTalk .talk-log')).toContainText(`You show Hank Walden ${LOOKS}.`);
  await feed(page, { type: 'npcSay', v: 1, seq: 9, npcId: 'hank', toPlayerId: 'p_me', replyTo: 'ask1', text: "That's a bluewart. Don't.", fallback: false, care: false });
  await expect(page.locator('#npcTalk .talk-log')).toContainText("Hank Walden: That's a bluewart. Don't.");
  // a second ask the server refuses: said in the box, not as a note
  await page.locator('#npcTalk .ask-open').click();
  await page.locator('#npcTalk .ask-list button').first().click();
  await feed(page, { type: 'error', v: 1, seq: 0, code: 'act_refused', replyTo: 'ask2', reason: "you're not carrying that" });
  await expect(page.locator('#npcTalk .talk-log')).toContainText("You're not carrying that.");
  expect(errors).toEqual([]);
});

test('poisoned: the ghost card uses the words for that cause, or the plain death words without them', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await setUp(page, step);
  await page.evaluate(() => __h.set(__h.P.x, __h.P.z, 0, 0));
  await feed(page, {
    type: 'ghost', v: 1, seq: 0, state: 'ghost', cause: 'poisoned', diedAt: Date.now() - 1000, msLeft: 5 * 86_400_000, livesLeft: 2,
  });
  const card = (await page.evaluate(() => __h.ghost())).card;
  expect(card).not.toBeNull();
  const want = WORDS.deathBy?.poisoned ?? WORDS.death;
  expect(card[0]).toBe(want.title);
  expect(card.join(' ')).toContain(want.text);
  expect(errors).toEqual([]);
});

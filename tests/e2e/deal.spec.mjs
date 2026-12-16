// The deal card (agreements.md §21.7, backend2's #245), without a server: __h.net feeds what the server would send
// (parsed by the real schema) and __h.fakeOnline records what the game would send. Structured choices only (§15);
// the NPC's line is the only feedback, never prices, values or trust.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
const DAY = 86_400_000;

/** Online (fake), Hank `d` metres ahead, a bag with glowcaps, duskberries and the knife. */
async function setup(page, step, d = 2) {
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await page.evaluate(
    ({ me, d, npcs }) => {
      __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs });
      __h.net({
        type: 'inventory',
        v: 1,
        seq: 2,
        capacity: 8,
        items: [
          { item: 'knife', qty: 1 },
          { item: 'glowcap', qty: 3 },
          { item: 'duskberry', qty: 2 },
        ],
      });
    },
    { me, d, npcs: [npc('hank', 'Hank Walden', me.x, me.z - d)] },
  );
  await step(90);
  return me;
}
const deal = (page) => page.evaluate(() => __h.deal());
const sent = async (page) => (await page.evaluate(() => __h.sent())).deal;
const wares = (replyTo) => ({
  type: 'dealWares',
  v: 1,
  seq: 0,
  replyTo,
  npcId: 'hank',
  stock: [
    { item: 'capcrab-cap', qty: 1 },
    { item: 'twig', qty: 5 },
  ],
  lends: ['capcrab-cap'],
});
const cardMsg = (replyTo, terms, ok, line, why) => ({ type: 'dealCard', v: 1, seq: 0, replyTo, terms, ok, line, ...(why && { why }) });
const row = (page, side, item) => page.locator(`#deal .deal-col:nth-child(${side}) .deal-row[data-item="${item}"]`);

async function openCard(page, step) {
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Make a deal with Hank Walden' }).click();
  expect((await deal(page)).open).toBe(false); // not until Hank answers
  expect(await sent(page)).toEqual([{ type: 'wares', npcId: 'hank' }]);
  await page.evaluate((m) => __h.net(m), wares('deal1'));
  await step(1);
  expect((await deal(page)).open).toBe(true);
}

test('A → Make a deal: asks Hank what he has; a trade is checked, and Agree sends exactly the terms he said yes to', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await setup(page, step);
  await openCard(page, step);
  // no text field anywhere, and the knife (not tradable) isn't offered
  expect((await deal(page)).inputs).toBe(0);
  await expect(page.locator('#deal .deal-row[data-item="knife"]')).toHaveCount(0);
  expect((await deal(page)).line).toBe('What will you give, and what would you like?');
  // three quick changes, in one go so a busy machine can't space them past the debounce (the card re-renders each time)
  await page.evaluate(() => {
    const more = (col, item, name) =>
      document.querySelector(`#deal .deal-col:nth-child(${col}) .deal-row[data-item="${item}"] button[aria-label="${name}"]`).click();
    more(1, 'glowcap', 'One more Glowcap');
    more(2, 'twig', 'One more Twig');
    more(2, 'twig', 'One more Twig');
  });
  // debounced: one offer, for the final terms
  await page.waitForTimeout(1200);
  const offers = (await sent(page)).filter((a) => a.type === 'offer');
  expect(offers).toHaveLength(1);
  const t = { kind: 'trade', npcId: 'hank', give: [{ item: 'glowcap', qty: 1 }], get: [{ item: 'twig', qty: 2 }] };
  expect(offers[0].terms).toEqual(t);
  expect((await deal(page)).canAgree).toBe(false);
  await page.evaluate((m) => __h.net(m), cardMsg('deal2', t, true, 'Fair enough, <b>friend</b>.'));
  await step(1);
  const s = await deal(page);
  expect(s.line).toBe('Fair enough, <b>friend</b>.'); // as text
  await expect(page.locator('#deal .deal-line b')).toHaveCount(0);
  expect(s.canAgree).toBe(true);
  await page.locator('#deal button.agree').click();
  expect((await sent(page)).at(-1)).toEqual({ type: 'agree', terms: t });
  // done: the line shows as a note, and the card closes
  await page.evaluate(
    (t) =>
      __h.net({ type: 'dealDone', v: 1, seq: 0, replyTo: 'deal3', deal: { ...t, id: 'd1', playerId: 'p_me', status: 'done', createdAt: Date.now() }, line: 'Done.' }),
    t,
  );
  await step(1);
  expect((await deal(page)).open).toBe(false);
  expect((await page.evaluate(() => __h.notes())).at(-1)).toBe('Hank Walden: Done.');
  expect(errors).toEqual([]);
});

test('Agree follows the NPC: a no greys it, a change of terms greys it until he answers again', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await setup(page, step);
  await openCard(page, step);
  await row(page, 1, 'duskberry').getByRole('button', { name: 'One more Duskberries' }).click();
  await page.waitForTimeout(500);
  const t1 = { kind: 'trade', npcId: 'hank', give: [{ item: 'duskberry', qty: 1 }], get: [] };
  expect((await sent(page)).at(-1)).toEqual({ type: 'offer', terms: t1 });
  await page.evaluate((m) => __h.net(m), cardMsg('deal2', t1, false, "That's not much of a trade.", 'too_little'));
  await step(1);
  expect(await deal(page)).toMatchObject({ line: "That's not much of a trade.", canAgree: false });
  await expect(page.locator('#deal button.agree')).toBeDisabled();
  // a yes to old terms doesn't count for new ones
  await row(page, 1, 'duskberry').getByRole('button', { name: 'One more Duskberries' }).click();
  await page.evaluate((m) => __h.net(m), cardMsg('deal2', t1, true, 'Fine.'));
  await step(1);
  expect((await deal(page)).canAgree).toBe(false);
  // Esc closes it
  await page.keyboard.press('Escape');
  expect((await deal(page)).open).toBe(false);
  expect(errors).toEqual([]);
});

test('Borrow: only what Hank lends, with a due day in New York days from the server clock; walking away closes the card', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await setup(page, step);
  await openCard(page, step);
  await page.locator('#deal .deal-tabs [data-kind="lend"]').click();
  await expect(page.locator('#deal .deal-row')).toHaveCount(1);
  await expect(page.locator('#deal .deal-row')).toHaveAttribute('data-item', 'capcrab-cap');
  const days = await page.locator('#deal .deal-due button').allTextContents();
  expect(days[0]).toBe('until dawn');
  expect(days[1]).toBe('tomorrow');
  expect(days).toHaveLength(8);
  expect(days.slice(2).every((d) => /^by (next )?(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day$/.test(d))).toBe(true);
  await page.getByRole('button', { name: 'One more Outgrown cap' }).click();
  await page.locator('#deal .deal-due button', { hasText: 'until dawn' }).click();
  await page.waitForTimeout(1200);
  const t = (await deal(page)).terms;
  expect(t).toMatchObject({ kind: 'lend', give: [], get: [{ item: 'capcrab-cap', qty: 1 }] });
  // until dawn: the next 05:30 in New York, within a day
  expect(t.dueAt - Date.now()).toBeGreaterThan(0);
  expect(t.dueAt - Date.now()).toBeLessThanOrEqual(DAY);
  expect(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' }).format(t.dueAt),
  ).toBe('05:30');
  await page.evaluate((me) => __h.set(me.x, me.z + 6, 0, 0), me);
  await step(2);
  expect((await deal(page)).open).toBe(false);
  expect(errors).toEqual([]);
});

test("a refusal to show wares (asleep, busy, too far) shows Hank's line and opens no card; solo there is no deal", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.keyboard.press('KeyA');
  await expect(page.locator('#actions button', { hasText: 'Make a deal' })).toHaveCount(0); // solo
  await page.keyboard.press('KeyA');
  await setup(page, step);
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Make a deal with Hank Walden' }).click();
  await page.evaluate(() =>
    __h.net({ type: 'error', v: 1, seq: 0, code: 'act_refused', replyTo: 'deal1', reason: 'Not now, I am asleep on my feet.' }),
  );
  await step(1);
  expect((await deal(page)).open).toBe(false);
  expect((await page.evaluate(() => __h.notes())).at(-1)).toBe('Hank Walden: Not now, I am asleep on my feet.');
  expect(errors).toEqual([]);
});

test('the talk box has Make a deal; Promises in the journal, with Settle only near the NPC; reminders as notes', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await setup(page, step);
  await page.keyboard.press('Space');
  await page.locator('#npcTalk .deal-open').click();
  expect(await sent(page)).toEqual([{ type: 'wares', npcId: 'hank' }]);
  // agreements: one lend, one promise late
  const due = Date.now() + 2 * DAY;
  const base = { npcId: 'hank', playerId: 'p_me', createdAt: Date.now() };
  await page.evaluate(
    ({ base, due }) =>
      __h.net({
        type: 'agreements',
        v: 1,
        seq: 0,
        deals: [
          { ...base, id: 'd1', kind: 'lend', give: [], get: [{ item: 'capcrab-cap', qty: 1 }], dueAt: due, status: 'open' },
          { ...base, id: 'd2', kind: 'promise', give: [{ item: 'duskberry', qty: 2 }], get: [], dueAt: due, status: 'late' },
          { ...base, id: 'd3', kind: 'trade', give: [{ item: 'twig', qty: 1 }], get: [], status: 'done' },
        ],
        events: [{ dealId: 'd2', kind: 'late' }],
      }),
    { base, due },
  );
  expect((await page.evaluate(() => __h.notes())).at(-1)).toBe('Hank Walden is still waiting for 2 duskberries.');
  // no journal has been given yet: the panel is only Promises
  await expect(page.locator('#bookBtn')).toHaveText('Promises (J)');
  await page.keyboard.press('KeyJ');
  await step(1);
  await expect(page.locator('#journal h2')).toHaveText('Promises');
  await expect(page.locator('#journal p')).toHaveCount(0);
  const p = (await deal(page)).promises;
  expect(p).toHaveLength(2);
  expect(p[0]).toMatch(/^Hank Walden's outgrown cap, back by \w+day$/);
  expect(p[1]).toMatch(/^You owe Hank Walden 2 duskberries by \w+day \(late\)$/);
  await expect(page.locator('#journal .promises li[data-deal="d1"] button')).toHaveText('Hand back');
  await page.locator('#journal .promises li[data-deal="d1"] button').click();
  expect((await sent(page)).at(-1)).toEqual({ type: 'settle', dealId: 'd1' });
  // far away: Find Hank to settle
  await page.evaluate((me) => __h.set(me.x, me.z + 20, 0, 0), me);
  await step(2);
  await expect(page.locator('#journal .promises li[data-deal="d2"] button')).toHaveText('Find Hank Walden to settle');
  await expect(page.locator('#journal .promises li[data-deal="d2"] button')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('a card left open past midnight asks again, and Agree sends the terms the NPC echoed', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await setup(page, step);
  await openCard(page, step);
  await page.locator('#deal .deal-tabs [data-kind="lend"]').click();
  await page.getByRole('button', { name: 'One more Outgrown cap' }).click();
  await page.waitForTimeout(1200);
  const t1 = (await deal(page)).terms;
  expect((await sent(page)).at(-1)).toEqual({ type: 'offer', terms: t1 });
  await page.evaluate((m) => __h.net(m), cardMsg('deal2', t1, true, 'Bring it back, mind.'));
  await step(1);
  expect((await deal(page)).canAgree).toBe(true);
  // the server's clock is now a day on: "tomorrow" is a new dueAt, so the card asks again by itself
  await page.evaluate(
    ({ npcs, DAY }) =>
      __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now() + DAY, tick: 0, resumed: true, players: [], npcs }),
    { npcs: [npc('hank', 'Hank Walden', me.x, me.z - 2)], DAY },
  );
  await step(31);
  await page.waitForTimeout(1200);
  const t2 = (await deal(page)).terms;
  expect(t2.dueAt).toBeGreaterThan(t1.dueAt);
  expect((await sent(page)).at(-1)).toEqual({ type: 'offer', terms: t2 });
  expect((await deal(page)).canAgree).toBe(false);
  await page.evaluate((m) => __h.net(m), cardMsg('deal3', t2, true, 'Still fine.'));
  await step(1);
  await page.locator('#deal button.agree').click();
  expect((await sent(page)).at(-1)).toEqual({ type: 'agree', terms: t2 });
  expect(errors).toEqual([]);
});

// dealSuggest (backend2's #264): the NPC puts a deal forward in talk. It's a button in the talk box, never a card that
// opens by itself (the PM); the card opens filled in, and Agree still binds only what the NPC said yes to.
const suggest = (npcId, terms, ok, line) => ({ type: 'dealSuggest', v: 1, seq: 0, npcId, terms, ok, line });
const talk = (page) => page.evaluate(() => __h.talk());

test('a deal Hank suggests is a button in the talk box; it opens the card filled in, and Agree sends those terms', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await setup(page, step);
  await page.keyboard.press('Space');
  const t = { kind: 'trade', npcId: 'hank', give: [{ item: 'glowcap', qty: 2 }], get: [{ item: 'twig', qty: 1 }] };
  await page.evaluate((m) => __h.net(m), suggest('hank', t, true, 'Two of those caps for a twig, then.'));
  await step(1);
  expect((await talk(page)).suggested).toBe('Two of those caps for a twig, then.');
  expect((await deal(page)).open).toBe(false); // never opens by itself
  expect(await sent(page)).toEqual([]);
  await page.locator('#npcTalk .deal-suggest').click();
  expect(await sent(page)).toEqual([{ type: 'wares', npcId: 'hank' }]);
  await page.evaluate((m) => __h.net(m), wares('deal1'));
  await step(1);
  const s = await deal(page);
  expect(s.open).toBe(true);
  expect(s.terms).toEqual(t);
  expect(s.line).toBe('Two of those caps for a twig, then.');
  expect(s.canAgree).toBe(true);
  await page.locator('#deal button.agree').click();
  expect((await sent(page)).at(-1)).toEqual({ type: 'agree', terms: t });
  expect(errors).toEqual([]);
});

test('a suggestion shows only in the talk box with that NPC: a newer one replaces it, and closing drops it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await setup(page, step);
  const t = (qty) => ({ kind: 'trade', npcId: 'hank', give: [{ item: 'glowcap', qty }], get: [{ item: 'twig', qty: 1 }] });
  // not talking: dropped
  await page.evaluate((m) => __h.net(m), suggest('hank', t(1), true, 'Early.'));
  await page.keyboard.press('Space');
  await step(1);
  expect((await talk(page)).suggested).toBe(null);
  await expect(page.locator('#npcTalk .deal-suggest')).toBeHidden();
  // someone else's: dropped
  await page.evaluate((m) => __h.net(m), suggest('bagel', { ...t(1), npcId: 'bagel' }, true, 'Not yours.'));
  await step(1);
  expect((await talk(page)).suggested).toBe(null);
  // a newer one replaces the older
  await page.evaluate((m) => __h.net(m), suggest('hank', t(1), true, 'One cap.'));
  await page.evaluate((m) => __h.net(m), suggest('hank', t(2), false, 'Two caps, maybe.'));
  await step(1);
  expect((await talk(page)).suggested).toBe('Two caps, maybe.');
  await expect(page.locator('#npcTalk .deal-suggest')).toBeVisible();
  // closing drops it
  await page.keyboard.press('Escape');
  await step(1);
  await page.keyboard.press('Space');
  await step(1);
  expect((await talk(page)).open).toBe(true);
  expect((await talk(page)).suggested).toBe(null);
  await expect(page.locator('#npcTalk .deal-suggest')).toBeHidden();
  expect(errors).toEqual([]);
});

test('suggested terms the card cannot show exactly are asked about again, and Agree waits for the answer', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await setup(page, step);
  await page.keyboard.press('Space');
  // twig isn't in your bag, so the card can't put it on your side
  const t = { kind: 'trade', npcId: 'hank', give: [{ item: 'twig', qty: 1 }, { item: 'glowcap', qty: 1 }], get: [{ item: 'capcrab-cap', qty: 1 }] };
  await page.evaluate((m) => __h.net(m), suggest('hank', t, true, 'A twig and a cap for my old cap.'));
  await step(1);
  await page.locator('#npcTalk .deal-suggest').click();
  await page.evaluate((m) => __h.net(m), wares('deal1'));
  await step(1);
  const shown = { kind: 'trade', npcId: 'hank', give: [{ item: 'glowcap', qty: 1 }], get: [{ item: 'capcrab-cap', qty: 1 }] };
  expect((await deal(page)).terms).toEqual(shown);
  expect((await deal(page)).canAgree).toBe(false);
  await page.waitForTimeout(100);
  const offers = (await sent(page)).filter((a) => a.type === 'offer');
  expect(offers.map((o) => o.terms)).toEqual([shown]);
  expect(errors).toEqual([]);
});

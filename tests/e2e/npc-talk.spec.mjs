// Talking with the town's NPCs in the 3D game (npcs.md §5, CLAUDE.md §3), without a server: __h.net feeds what the
// server would send (parsed by the real schema) and __h.fakeOnline records what the game would send.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const npc = (id, name, x, z, over = {}) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [], ...over });
const say = (over) => ({ type: 'npcSay', v: 1, seq: 9, npcId: 'hank', toPlayerId: 'p_me', replyTo: 'm1', text: 'Mm.', fallback: false, care: false, ...over });

/** You stand facing -z with Hank `d` metres ahead and Bagel off to the side. */
async function meet(page, step, d = 2) {
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await page.evaluate(
    ({ me, d, npcs }) =>
      __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs }),
    { me, d, npcs: [npc('hank', 'Hank Walden', me.x, me.z - d), npc('bagel', 'Bagel', me.x + 12, me.z - 12)] },
  );
  await step(90); // let them ease into place
  return me;
}
const talk = (page) => page.evaluate(() => __h.talk());

test('the town NPCs are drawn where the server says, with names', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await meet(page, step);
  const folk = await page.evaluate(() => __h.townsfolk());
  expect(folk.map((t) => t.name)).toEqual(['Hank Walden', 'Bagel']);
  expect(folk[0].x).toBeCloseTo(me.x, 1);
  expect(folk[0].z).toBeCloseTo(me.z - 2, 1);
  await expect(page.locator('.settler-name.npc', { hasText: 'Hank Walden' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Space near Hank opens a real conversation: you type, he thinks, he answers', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await meet(page, step);
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk')).toBeVisible();
  await expect(page.locator('#npcTalk > b')).toHaveText('Hank Walden');
  await expect(page.locator('#npcTalk input')).toBeFocused();
  await page.keyboard.type('what do you trap <b>here</b>?');
  await expect(page.locator('#npcTalk .you-typing')).toBeVisible();
  // typing in the box never walks you anywhere
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await step(5);
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  await page.keyboard.press('Enter');
  const sent = await page.evaluate(() => __h.sent());
  expect(sent.talk).toEqual([{ npcId: 'hank', text: 'what do you trap <b>here</b>?' }]);
  expect(sent.typing).toBeGreaterThan(0);
  expect((await talk(page)).lines).toEqual(['You: what do you trap <b>here</b>?', '…']);
  await page.evaluate(() => __h.net({ type: 'npcThinking', v: 1, seq: 8, npcId: 'hank', replyTo: 'm1', text: 'Hank turns a snare over in his hands.' }));
  expect((await talk(page)).lines.at(-1)).toBe('Hank turns a snare over in his hands.');
  await page.evaluate((m) => __h.net(m), say({ text: 'Rabbits. <i>Mostly</i>.' }));
  expect((await talk(page)).lines).toEqual(['You: what do you trap <b>here</b>?', 'Hank Walden: Rabbits. <i>Mostly</i>.']);
  await expect(page.locator('#npcTalk i')).toHaveCount(0); // text, never HTML
  expect(errors).toEqual([]);
});

test('too far does nothing; Esc, a click outside, Space and walking away each close it; only closing it yourself says you left', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await meet(page, step, 5);
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk')).toHaveCount(0);
  await meet(page, step, 2);
  for (const close of ['esc', 'click', 'space', 'walk']) {
    await page.keyboard.press('Space');
    await expect(page.locator('#npcTalk')).toBeVisible();
    if (close === 'esc') await page.keyboard.press('Escape');
    if (close === 'click') await page.mouse.click(5, 5);
    if (close === 'space') {
      await page.locator('#npcTalk input').blur();
      await page.keyboard.press('Space');
    }
    if (close === 'walk') {
      await page.evaluate(() => __h.set(__h.P.x + 10, __h.P.z + 10, 0, 0));
      await step(2);
    }
    await expect(page.locator('#npcTalk')).toBeHidden();
    expect(await page.evaluate(() => __h.ui())).toBe('none');
    if (close === 'walk') await meet(page, step, 2);
  }
  // talkLeave (backend2's #487): once for each close of your own; walking away the server sees itself
  expect((await page.evaluate(() => __h.sent())).talkLeave).toEqual(['hank', 'hank', 'hank']);
});

test('an NPC who ends the talk closes the box; an opener waits in a bubble for Space', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await meet(page, step);
  // Hank speaks first while the box is closed
  await page.evaluate((m) => __h.net(m), say({ replyTo: 'opener:1', text: 'You again.' }));
  await step(1);
  await expect(page.locator('#bubbles .bubble')).toContainText('Space to answer');
  await page.keyboard.press('Space');
  expect((await talk(page)).lines).toEqual(['Hank Walden: You again.']);
  // answered: the line is in the box, so the bubble goes (not twice on screen)
  await expect(page.locator('#bubbles .bubble')).toHaveCount(0);
  // ...and ends it
  await page.evaluate((m) => __h.net(m), say({ replyTo: 'bye:1', text: 'Traps need checking.' }));
  await expect(page.locator('#npcTalk input')).toBeDisabled();
  await expect(page.locator('#npcTalk')).toBeHidden({ timeout: 6000 });
});

test('a refusal from the server is one plain line', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await meet(page, step);
  await page.keyboard.press('Space');
  await page.keyboard.type('hello');
  await page.keyboard.press('Enter');
  await page.evaluate(() => __h.net({ type: 'error', v: 1, seq: 9, code: 'npc_busy', replyTo: 'm1' }));
  expect((await talk(page)).lines.at(-1)).toBe('Hank Walden is busy with someone just now. Try again a little later.');
});

test('with a fae and Hank both in reach, Space goes to Hank, who can answer', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await meet(page, step, 2.5);
  // a world-drawn person nearer than Hank, also in front
  const near = await page.evaluate(({ x, z }) => {
    const g = __h.people().find((w) => w.kind !== '');
    __h.set(g.x, g.z + 1, 0, 0);
    return { x: g.x, z: g.z };
  }, me);
  await page.evaluate(
    ({ x, z }) => __h.net({ type: 'snap', v: 1, seq: 0, tick: 1, players: [], npcs: [{ id: 'hank', name: 'Hank Walden', x, y: 0, z: z - 0.5, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }] }),
    near,
  );
  await step(90);
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk > b')).toHaveText('Hank Walden');
});

test('solo (no connection): no townsfolk, and Space still gives the old pre-written line', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  expect(await page.evaluate(() => __h.townsfolk())).toEqual([]);
  // walk up to a goblin, as before
  await page.evaluate(() => {
    const g = __h.people()[0];
    __h.set(g.x, g.z + 1.5, 0, 0);
  });
  await step(1);
  await page.keyboard.press('Space');
  await expect(page.locator('#talk')).toBeVisible();
  await expect(page.locator('#npcTalk')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a walking NPC follows the server\'s path round trees (legs), not a straight line', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  // halfway along a leg from (0,100) to (10,100) whose waypoint is (5,104): the path's midpoint is the waypoint
  await page.evaluate(() =>
    __h.net({
      type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
      npcs: [{ id: 'hank', name: 'Hank Walden', x: 5, y: 0, z: 102, rotY: 0, routeOffsetMs: Date.now() - 30_000, pausedAt: null,
        spots: [{ x: 0, z: 100 }, { x: 10, z: 100 }], legs: [[{ x: 5, z: 104 }], []] }],
    }),
  );
  await step(120);
  const h = await page.evaluate(() => __h.townsfolk().find((t) => t.id === 'hank'));
  expect(h.z).toBeGreaterThan(103); // a straight walk would be at z 100
  expect(Math.abs(h.x - 5)).toBeLessThan(1.5);
  expect(errors).toEqual([]);
});

test("Hank's banjo: always on his back, played standing still in the evening, on his back to talk and by day", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  const hank = () => page.evaluate(() => __h.townsfolk().find((t) => t.id === 'hank'));
  const welcome = (over) =>
    page.evaluate(
      ([me, over]) =>
        __h.net({
          type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
          npcs: [{ id: 'hank', name: 'Hank Walden', x: me[0] + 3, y: 0, z: me[1], rotY: 0, routeOffsetMs: 0, pausedAt: null, spots: [], ...over }],
        }),
      [me, over],
    );
  await page.evaluate(() => __h.townHour(20));
  await welcome({});
  await expect.poll(async () => (await hank())?.biped, { timeout: 20000 }).toBe(true);
  await step(90);
  // evening, standing still: he plays
  expect(await hank()).toMatchObject({ clip: 'play_banjo', parts: expect.arrayContaining(['banjo.held']) });
  expect((await hank()).parts).not.toContain('banjo');
  // walking: on his back
  await page.evaluate(([x, z]) => __h.net({ type: 'snap', v: 1, seq: 2, tick: 1, players: [], npcs: [{ id: 'hank', name: 'Hank Walden', x: x + 9, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: null, spots: [] }] }), me);
  await step(5);
  expect(await hank()).toMatchObject({ clip: 'walk' });
  expect((await hank()).parts).toContain('banjo');
  expect((await hank()).parts).not.toContain('banjo.held');
  // talking: put away
  await page.evaluate(([x, z]) => __h.net({ type: 'snap', v: 1, seq: 3, tick: 2, players: [], npcs: [{ id: 'hank', name: 'Hank Walden', x: x + 9, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }] }), me);
  await step(120);
  expect(await hank()).toMatchObject({ clip: 'talk' });
  expect((await hank()).parts).not.toContain('banjo.held');
  expect((await hank()).parts).toContain('banjo');
  // by day: on his back, never in his hands
  await page.evaluate(() => __h.townHour(11));
  await step(5);
  expect((await hank()).parts).toContain('banjo');
  expect((await hank()).parts).not.toContain('banjo.held');
  await page.evaluate(() => __h.townHour(null));
  expect(errors).toEqual([]);
});

// Group talk (multiplayer.md §12, backend2's #468): talkGroup says who's in it; talkHeard brings the others' lines.
const heard = (over) => ({ type: 'talkHeard', v: 1, seq: 9, npcId: 'hank', kind: 'player', speakerId: 'p_kip', speakerName: 'Kip', text: 'Hi.', fallback: false, ...over });
const group = (members) => ({ type: 'talkGroup', v: 1, seq: 9, npcId: 'hank', members });
const ME = { id: 'p_me', name: 'Me' };

test('group talk: who is with you, who joins and leaves, the others\' lines as text; a goodbye to everyone ends it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await meet(page, step);
  // Kip is already talking with Hank; you walk up and join
  await page.evaluate((m) => __h.net(m), group([{ id: 'p_kip', name: 'Kip' }, ME]));
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk .talk-with')).toHaveText('with Kip');
  expect((await talk(page)).group).toEqual(['Kip']);
  // Mo joins; Kip's line and Hank's answer to Kip come through
  await page.evaluate((m) => __h.net(m), group([{ id: 'p_kip', name: 'Kip' }, ME, { id: 'p_mo', name: 'Mo' }]));
  await page.evaluate((m) => __h.net(m), heard({ text: 'Did you hear <b>that</b>?' }));
  await page.evaluate((m) => __h.net(m), heard({ kind: 'npc', speakerId: 'hank', speakerName: 'Hank Walden', toPlayerId: 'p_kip', text: 'The river.' }));
  await expect(page.locator('#npcTalk .talk-with')).toHaveText('with Kip, Mo');
  expect((await talk(page)).lines).toEqual(['Mo joins you.', 'Kip: Did you hear <b>that</b>?', 'Hank Walden: The river.']);
  await expect(page.locator('#npcTalk .talk-log b')).toHaveCount(0); // text, never HTML
  // Kip walks off; then Mo: one-to-one again, and the box stays open
  await page.evaluate((m) => __h.net(m), group([ME, { id: 'p_mo', name: 'Mo' }]));
  await page.evaluate((m) => __h.net(m), group([]));
  expect((await talk(page)).lines.slice(-2)).toEqual(['Kip leaves.', 'Mo leaves.']);
  await expect(page.locator('#npcTalk .talk-with')).toBeHidden();
  expect((await talk(page)).open).toBe(true);
  // a group again, and Hank's goodbye to everyone ends it
  await page.evaluate((m) => __h.net(m), group([ME, { id: 'p_mo', name: 'Mo' }]));
  await page.evaluate((m) => __h.net(m), heard({ kind: 'npc', speakerId: 'hank', speakerName: 'Hank Walden', text: 'Traps need checking.' }));
  await expect(page.locator('#npcTalk input')).toBeDisabled();
  await expect(page.locator('#npcTalk')).toBeHidden({ timeout: 6000 });
  expect(errors).toEqual([]);
});

test('a full or private talk: one plain line that never says why', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await meet(page, step);
  await page.keyboard.press('Space');
  await page.keyboard.type('hello');
  await page.keyboard.press('Enter');
  await page.evaluate(() => __h.net({ type: 'error', v: 1, seq: 9, code: 'npc_busy', replyTo: 'm1' }));
  expect((await talk(page)).lines.at(-1)).toBe('Hank Walden is busy with someone just now. Try again a little later.');
});

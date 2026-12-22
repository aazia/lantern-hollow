// Your camp (survival.md §16.2): A → Pitch your tent here shows visuals' claim preview ahead of you, judged by the
// server's own rules; Enter pitches it. Camps from the server are drawn; A → Save and Quit says goodnight.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const kit = (page) =>
  feed(page, { type: 'inventory', v: 1, seq: 2, capacity: 16, items: [{ item: 'tent-kit', qty: 1 }] });
const menu = () => (page) => page.locator('#actions button span').allTextContents();

/** Stand 2.8 m behind a spot the rules accept, facing it (yaw 0 faces -z). */
async function faceGoodSpot(page) {
  const at = await page.evaluate(() => {
    for (let z = 100; z > -100; z -= 3)
      for (let dx = 8; dx < 30; dx += 2)
        for (const s of [-1, 1]) {
          const x = __h.rx(z) + s * dx;
          if (__h.spotProblem(x, z, 'ridge') === null && !/river|water/.test(__h.spotProblem(x, z + 2.8, 'ridge') ?? ''))
            return { x, z };
        }
    return null;
  });
  expect(at).not.toBeNull();
  await page.evaluate(({ x, z }) => __h.set(x, z + 2.8, 0, 0), at);
  return at;
}

test('A → Pitch: the spot follows you, says why not, and Enter pitches it where it stands', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await kit(page);
  await page.keyboard.press('KeyA');
  expect(await menu()(page)).not.toContain('Pitch your tent here'); // solo: nobody to ask
  await page.keyboard.press('KeyA');
  await page.evaluate(() => __h.fakeOnline());
  // on the arrival bank: a clearing
  await page.keyboard.press('KeyA');
  expect(await menu()(page)).toContain('Pitch your tent here');
  await page.locator('#actions button', { hasText: 'Pitch your tent here' }).click();
  await expect.poll(() => page.evaluate(() => __h.tentPitch().choosing)).toBe(true);
  await step(2);
  let s = await page.evaluate(() => __h.tentPitch());
  expect(s.ui).toBe('pitch');
  expect(s.why).not.toBeNull();
  await expect(page.locator('#pitchHint')).toContainText('Not here:');
  await page.keyboard.press('Enter'); // a bad spot: nothing is sent, the chat doesn't open
  expect((await page.evaluate(() => __h.sent())).act).toEqual([]);
  expect(await page.evaluate(() => __h.ui())).toBe('pitch');
  // walk to a good spot (the preview follows)
  const at = await faceGoodSpot(page);
  await step(2);
  s = await page.evaluate(() => __h.tentPitch());
  expect(s.why).toBeNull();
  expect(s.spot.x).toBeCloseTo(at.x, 1);
  expect(s.spot.z).toBeCloseTo(at.z, 1);
  await expect(page.locator('#pitchHint')).toContainText('Enter to pitch your tent here');
  await page.keyboard.press('Enter');
  const [sent] = (await page.evaluate(() => __h.sent())).act;
  expect(sent).toMatchObject({ type: 'pitch', shape: 'ridge' });
  expect(sent.x).toBeCloseTo(at.x, 1);
  expect(sent.colour).toMatch(/^#[0-9a-f]{6}$/i);
  expect(await page.evaluate(() => __h.tentPitch())).toMatchObject({ ui: 'none', choosing: false, hint: null });
  expect(await page.evaluate(() => __h.survival().notes)).toContain('You mark out your spot. The tent goes up at dawn.');
  // another camp right there now makes it a bad spot
  await feed(page, {
    type: 'camps', v: 1, seq: 3,
    camps: [{ playerId: 'p2', name: 'Bramble', claim: { x: at.x + 2, z: at.z, shape: 'dome', colour: '#c88a5a', standsAt: Date.now() + 3600_000 } }],
  });
  expect(await page.evaluate(({ x, z }) => __h.spotProblem(x, z, 'ridge'), at)).toBe('too close to another camp');
  // Esc puts the kit away
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Pitch your tent here' }).click();
  await expect.poll(() => page.evaluate(() => __h.tentPitch().choosing)).toBe(true);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => __h.tentPitch())).toMatchObject({ ui: 'none', choosing: false });
  expect(errors).toEqual([]);
});

test('camps are drawn; in your own tent A → Sleep says goodnight, closes, and you no longer move', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await feed(page, {
    type: 'camps', v: 1, seq: 4,
    camps: [
      { playerId: 'p_me', name: 'Me', tent: { x: me[0] + 1, z: me[1], shape: 'ridge', colour: '#7a9a8a' } },
      { playerId: 'p2', name: 'Bramble <b>x</b>', claim: { x: me[0] + 10, z: me[1], shape: 'dome', colour: '#c88a5a', standsAt: Date.now() } },
    ],
  });
  // a standing tent is the tent, Astra's claim stake and the tent frog beside its door; a claim is its marker
  await expect.poll(() => page.evaluate(() => __h.camps().map((c) => c.drawn))).toEqual([3, 1]);
  await page.keyboard.press('KeyA');
  expect(await menu()(page)).toContain('Save and Quit');
  await page.locator('#actions button', { hasText: 'Save and Quit' }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'sleep' }]);
  await feed(page, { type: 'slept', v: 1, seq: 5, replyTo: 'act1' });
  await expect(page.locator('#fadeT')).toHaveText("Goodnight. You sleep in your tent. Come back any time; you'll wake here.");
  await step(5); // this test stands you 1 m from your tent's middle: its (solid) back has pushed you out by now
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  // far from your tent there is no Sleep
  expect(errors).toEqual([]);
});

test('before the tent stands, at your claim A → Save and Quit (under the stars); away from it, no Save and Quit', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await feed(page, {
    type: 'camps', v: 1, seq: 4,
    camps: [{ playerId: 'p_me', name: 'Me', claim: { x: me[0] + 1, z: me[1], shape: 'ridge', colour: '#7a9a8a', standsAt: Date.now() + 3600_000 } }],
  });
  await page.keyboard.press('KeyA');
  const items = await menu()(page);
  expect(items).toContain('Save and Quit');
  expect(items).not.toContain('Sleep in your tent'); // one label; the hint says which kind of rest
  await expect(page.locator('#actions button', { hasText: 'Save and Quit' })).toContainText('Sleep under the stars');
  await page.locator('#actions button', { hasText: 'Save and Quit' }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'sleep' }]);
  await feed(page, { type: 'slept', v: 1, seq: 5, replyTo: 'act1', underStars: true });
  await expect(page.locator('#fadeT')).toHaveText("Goodnight. You sleep under the stars at your spot. Come back any time; you'll wake here.");
  expect(errors).toEqual([]);
});

test('far from your claim there is no Sleep', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await feed(page, {
    type: 'camps', v: 1, seq: 4,
    camps: [{ playerId: 'p_me', name: 'Me', claim: { x: me[0] + 30, z: me[1], shape: 'ridge', colour: '#7a9a8a', standsAt: Date.now() + 3600_000 } }],
  });
  await page.keyboard.press('KeyA');
  expect((await menu()(page)).some((l) => l.startsWith('Sleep'))).toBe(false);
  expect(errors).toEqual([]);
});

test('a standing tent is solid, your own too; a claim is not; a ghost walks through; the server says where you wake', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const at = await faceGoodSpot(page);
  // the door faces the river: +x on the left bank, −x on the right
  const dir = await page.evaluate(({ x, z }) => (x < __h.rx(z) ? 1 : -1), at);
  const me = { x: at.x + dir * 3, z: at.z };
  const yaw = Math.atan2(dir, 0); // facing the tent: forward is (−sin, −cos)
  const welcome = (players) => ({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players, npcs: [] });
  // waking: the server has you 3 m in front of your door (more than 2 m from here), facing the tent
  await feed(page, welcome([{ id: 'p_me', name: 'Me', x: me.x, y: 0, z: me.z, rotY: yaw }]));
  expect(await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }))).toEqual(me);
  const camps = (standing) => ({
    type: 'camps',
    v: 1,
    seq: 0,
    camps: [
      {
        playerId: 'p_me',
        name: 'Me',
        ...(standing
          ? { tent: { x: at.x, z: at.z, shape: 'ridge', colour: 'moss' } }
          : { claim: { x: at.x, z: at.z, shape: 'ridge', colour: 'moss', standsAt: Date.now() + 3600e3 } }),
      },
    ],
  });
  /** Walk at the tent for 2 s from 3 m in front of its door; the closest you came to its middle. */
  const walk = async () => {
    await page.evaluate(({ me, yaw }) => __h.set(me.x, me.z, yaw, 0), { me, yaw });
    let closest = Infinity;
    await page.keyboard.down('ArrowUp');
    for (let k = 0; k < 40; k++) {
      await step(3);
      const p = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
      closest = Math.min(closest, Math.hypot(p.x - at.x, p.z - at.z));
    }
    await page.keyboard.up('ArrowUp');
    return closest;
  };
  await feed(page, camps(false));
  expect(await walk()).toBeLessThan(0.3); // a claim: you walk right over it
  await feed(page, camps(true));
  expect(await walk()).toBeGreaterThan(0.4); // your own standing tent: in at the door, stopped by the back
  await feed(page, { type: 'ghost', v: 1, seq: 0, state: 'ghost', diedAt: Date.now() - 86_400_000, msLeft: 86_400_000 });
  expect(await walk()).toBeLessThan(0.3); // a ghost: straight through
  expect(errors).toEqual([]);
});

test("a memorial tree: the preview leaves it room, as the server does (backend1's #430)", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const at = await faceGoodSpot(page);
  await feed(page, {
    type: 'memorials', v: 1, seq: 4,
    memorials: [{ id: 'm1', name: 'Mira', x: at.x + 1.5, z: at.z, diedAt: Date.now() - 86_400_000, growth: 0.2 }],
  });
  await step(1);
  expect(await page.evaluate(({ x, z }) => __h.spotProblem(x, z, 'ridge'), at)).toBe('too close to a memorial tree; leave it some room');
  // well away from it, the spot is fine again
  await feed(page, {
    type: 'memorials', v: 1, seq: 5,
    memorials: [{ id: 'm1', name: 'Mira', x: at.x + 12, z: at.z, diedAt: Date.now() - 86_400_000, growth: 0.2 }],
  });
  expect(await page.evaluate(({ x, z }) => __h.spotProblem(x, z, 'ridge'), at)).toBe(null);
  expect(errors).toEqual([]);
});

test('a tent is pitched once: with a spot marked or a tent standing, A offers no pitch', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await kit(page);
  const me = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await feed(page, { type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] });
  await page.keyboard.press('KeyA');
  expect(await menu()(page)).toContain('Pitch your tent here');
  await page.keyboard.press('KeyA');
  const claim = { x: me[0] + 40, z: me[1], shape: 'ridge', colour: '#7a9a8a', standsAt: Date.now() + 3600_000 };
  await feed(page, { type: 'camps', v: 1, seq: 4, camps: [{ playerId: 'p_me', name: 'Me', claim }] });
  await page.keyboard.press('KeyA');
  let items = await menu()(page);
  expect(items.some((t) => /Pitch your tent|Move your tent/.test(t))).toBe(false);
  await page.keyboard.press('KeyA');
  await feed(page, { type: 'camps', v: 1, seq: 5, camps: [{ playerId: 'p_me', name: 'Me', tent: { x: claim.x, z: claim.z, shape: 'ridge', colour: '#7a9a8a' } }] });
  await page.keyboard.press('KeyA');
  items = await menu()(page);
  expect(items.some((t) => /Pitch your tent|Move your tent/.test(t))).toBe(false);
  expect(errors).toEqual([]);
});

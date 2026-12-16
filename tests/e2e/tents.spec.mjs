// Your camp (survival.md §16.2): A → Pitch your tent here shows visuals' claim preview ahead of you, judged by the
// server's own rules; Enter pitches it. Camps from the server are drawn; A → Sleep in your tent says goodnight.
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
  await expect.poll(() => page.evaluate(() => __h.camps().map((c) => c.drawn))).toEqual([1, 1]);
  await page.keyboard.press('KeyA');
  expect(await menu()(page)).toContain('Sleep in your tent');
  await page.locator('#actions button', { hasText: 'Sleep in your tent' }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'sleep' }]);
  await feed(page, { type: 'slept', v: 1, seq: 5, replyTo: 'act1' });
  await expect(page.locator('#fadeT')).toHaveText('Goodnight. You sleep in your tent; reload the page to wake.');
  const before = await page.evaluate(() => [__h.P.x, __h.P.z]);
  await page.keyboard.down('ArrowUp');
  await step(30);
  await page.keyboard.up('ArrowUp');
  expect(await page.evaluate(() => [__h.P.x, __h.P.z])).toEqual(before);
  // far from your tent there is no Sleep
  expect(errors).toEqual([]);
});

test('before the tent stands, at your claim A → Sleep under the stars; away from it, no Sleep', async ({ page }) => {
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
  expect(items).toContain('Sleep under the stars');
  expect(items).not.toContain('Sleep in your tent');
  await page.locator('#actions button', { hasText: 'Sleep under the stars' }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'sleep' }]);
  await feed(page, { type: 'slept', v: 1, seq: 5, replyTo: 'act1', underStars: true });
  await expect(page.locator('#fadeT')).toHaveText('Goodnight. You sleep under the stars at your spot; reload the page to wake.');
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

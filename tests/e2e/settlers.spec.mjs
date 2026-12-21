// Other settlers (multiplayer.md §12), without a server: __h.net feeds welcome / snap / joined / left. The body is a
// placeholder from makeSettler() until visuals' biped lands; these tests check presence, names, movement and that
// chat bubbles sit over (and follow) the speaker's head.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const ent = (id, name, x, z, y = 0) => ({ id, name, x, y, z, rotY: 0 });

async function setup(page) {
  const { errors, step } = await openGame(page);
  await step(2);
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0); // facing -z
    return { x, z, y: __h.P.y };
  });
  return { errors, step, me };
}

test('the welcome draws everyone but you, with a name over each; snaps move them; left and joined', async ({ page }) => {
  const { errors, step, me } = await setup(page);
  const kip = ent('p_kip', 'Kip <b>', me.x + 0.5, me.z - 4, me.y);
  await page.evaluate((m) => __h.net(m), {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [],
    players: [ent('p_me', 'Me', me.x, me.z, me.y), kip],
  });
  await step(2);
  let s = await page.evaluate(() => __h.settlers());
  expect(s.map((p) => p.id)).toEqual(['p_kip']);
  const name = page.locator('.settler-name');
  await expect(name).toHaveText('Kip <b>'); // text, never HTML
  await expect(name).toBeVisible();

  // a snap moves Kip; the body eases there
  await page.evaluate((m) => __h.net(m), { type: 'snap', v: 1, seq: 0, tick: 1, npcs: [], players: [ent('p_me', 'Me', me.x, me.z, me.y), { ...kip, x: me.x - 1 }] });
  await step(60);
  s = await page.evaluate(() => __h.settlers());
  expect(s[0].x).toBeCloseTo(me.x - 1, 1);

  // someone joins, then a snap without Kip means Kip has gone
  await page.evaluate((m) => __h.net(m), { type: 'joined', v: 1, seq: 2, player: ent('p_wren', 'Wren', me.x + 2, me.z - 6, me.y) });
  await step(1);
  expect((await page.evaluate(() => __h.settlers())).map((p) => p.id)).toEqual(['p_kip', 'p_wren']);
  await page.evaluate((m) => __h.net(m), { type: 'left', v: 1, seq: 3, playerId: 'p_wren' });
  await page.evaluate((m) => __h.net(m), { type: 'snap', v: 1, seq: 0, tick: 2, npcs: [], players: [ent('p_me', 'Me', me.x, me.z, me.y)] });
  await step(1);
  expect(await page.evaluate(() => __h.settlers())).toEqual([]);
  await expect(page.locator('.settler-name')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a chat bubble sits over the speaker's head and follows them", async ({ page }) => {
  const { step, me } = await setup(page);
  await page.evaluate((m) => __h.net(m), {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [],
    players: [ent('p_kip', 'Kip', me.x, me.z - 5, me.y)],
  });
  await page.evaluate((m) => __h.net(m), { type: 'chat', v: 1, seq: 2, fromId: 'p_kip', fromName: 'Kip', mode: 'say', text: 'over here', x: me.x, z: me.z - 5 });
  await step(2);
  const bubble = page.locator('#bubbles .bubble');
  const label = page.locator('.settler-name');
  const b0 = await bubble.boundingBox();
  const l0 = await label.boundingBox();
  expect(b0.y + b0.height).toBeLessThanOrEqual(l0.y + l0.height); // above the name, over the head
  expect(Math.abs(b0.x + b0.width / 2 - (l0.x + l0.width / 2))).toBeLessThan(4);
  // Kip walks to the right: the bubble goes along
  await page.evaluate((m) => __h.net(m), { type: 'snap', v: 1, seq: 0, tick: 1, npcs: [], players: [ent('p_kip', 'Kip', me.x + 2, me.z - 5, me.y)] });
  await step(40);
  const b1 = await bubble.boundingBox();
  expect(b1.x).toBeGreaterThan(b0.x + 20);
});

test('settlers and their names hide underwater', async ({ page }) => {
  const { step, me } = await setup(page);
  await page.evaluate((m) => __h.net(m), {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [],
    players: [ent('p_kip', 'Kip', me.x, me.z - 4, me.y)],
  });
  await step(2);
  await expect(page.locator('.settler-name')).toBeVisible();
  await page.evaluate(() => __h.dive());
  await step(2);
  await expect(page.locator('.settler-name')).toBeHidden();
});

test("each settler's body becomes visuals' biped settler once the kit loads", async ({ page }) => {
  const { errors, step, me } = await setup(page);
  await page.evaluate((m) => __h.net(m), {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [],
    players: [ent('p_kip', 'Kip', me.x, me.z - 3, me.y)],
  });
  await expect.poll(() => page.evaluate(() => __h.settlers()[0]?.biped), { timeout: 60000 }).toBe(true);
  await step(2);
  await expect(page.locator('.settler-name')).toBeVisible();
  expect(errors).toEqual([]);
});

test('a settler faces where they look and walk (their rotY is their view yaw; the model is built facing +z)', async ({ page }) => {
  const { errors, step, me } = await setup(page);
  // a player looking (and walking) east: forward is (−sin yaw, −cos yaw) = (1, 0), so yaw −π/2, as their game sends it
  const east = { ...ent('p_kip', 'Kip', me.x + 3, me.z, me.y), rotY: -Math.PI / 2 };
  await page.evaluate((m) => __h.net(m), {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [],
    players: [ent('p_me', 'Me', me.x, me.z, me.y), east],
  });
  await step(2);
  let f = (await page.evaluate(() => __h.settlers()))[0].facing;
  expect(f.x).toBeCloseTo(1, 2);
  expect(f.z).toBeCloseTo(0, 2);
  // turning to look north (−z, yaw 0): the model eases round to face −z
  await page.evaluate((m) => __h.net(m), { type: 'snap', v: 1, seq: 2, tick: 1, npcs: [], players: [{ ...east, rotY: 0 }] });
  await step(120);
  f = (await page.evaluate(() => __h.settlers()))[0].facing;
  expect(f.x).toBeCloseTo(0, 1);
  expect(f.z).toBeCloseTo(-1, 1);
  expect(errors).toEqual([]);
});

// two looks settler creation made (surprise(rng(7)) and surprise(rng(11)), checked by SettlerLook)
const LOOKS = JSON.parse(readFileSync(new URL('./looks.fixture.json', import.meta.url), 'utf8'));

test("each settler is drawn in their own look; a new look (joined again) re-dresses them; snaps keep it", async ({ page }) => {
  const { errors, step, me } = await setup(page);
  await page.evaluate((m) => __h.net(m), {
    type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: 0, tick: 0, resumed: false, npcs: [], look: LOOKS.a,
    players: [{ ...ent('p_me', 'Me', me.x, me.z, me.y), look: LOOKS.a }, { ...ent('p_kip', 'Kip', me.x + 1, me.z - 4, me.y), look: LOOKS.a }, ent('p_new', 'New', me.x - 1, me.z - 4, me.y)],
  });
  await expect.poll(async () => (await page.evaluate(() => __h.settlers())).map((s) => [s.id, s.look, s.biped]), { timeout: 20000 })
    .toEqual([['p_kip', true, true], ['p_new', false, true]]);
  // the newcomer makes their first settler: the server sends `joined` again with the look
  await page.evaluate((m) => __h.net(m), { type: 'joined', v: 1, seq: 2, player: { ...ent('p_new', 'Wren', me.x - 1, me.z - 4, me.y), look: LOOKS.b } });
  await expect.poll(async () => (await page.evaluate(() => __h.settlers())).find((s) => s.id === 'p_new'), { timeout: 20000 })
    .toMatchObject({ name: 'Wren', look: true, biped: true });
  // snaps never carry a look: it stays
  await page.evaluate((m) => __h.net(m), { type: 'snap', v: 1, seq: 3, tick: 1, npcs: [], players: [ent('p_kip', 'Kip', me.x + 1, me.z - 3, me.y), ent('p_new', 'Wren', me.x - 1, me.z - 3, me.y)] });
  await step(2);
  expect((await page.evaluate(() => __h.settlers())).map((s) => s.look)).toEqual([true, true]);
  // your own look dresses your body over the shoulder
  await page.evaluate(() => __h.view('third'));
  await expect.poll(async () => { await step(10); return (await page.evaluate(() => __h.view())).body; }, { timeout: 20000 }).toBe(true);
  await page.evaluate(() => __h.view('first'));
  expect(errors).toEqual([]);
});

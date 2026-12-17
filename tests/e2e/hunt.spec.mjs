// The server's creatures (survival.md §16.4, backend1's #223) and A → Hunt. __h.net feeds what the server would send.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
/** A creature standing still at (x, z), or walking to (tx, tz) over `ms`. */
const creature = (id, x, z, over = {}) => ({
  id, species: id.split(':')[0], mode: 'idle',
  motion: { x, z, alt: 0, rotY: 0, tx: x, tz: z, t0: 0, t1: 0 },
  ...over,
});
const dna = { seed: 7, born: 0, g: [40, -20, 10, 0, 0, 0, 0, 0], q: { oddEye: 60 } };
const snap = (creatures, serverTime) => ({ type: 'snap', v: 1, seq: 2, tick: 1, players: [], npcs: [], serverTime, creatures });
const wild = (page) => page.evaluate(() => __h.wild());
const ME = { x: 20, z: 60 };

test('creatures from your snaps are built from their DNA, walk their motion, and stay when a snap leaves them out', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await page.evaluate(({ x, z }) => __h.set(x, z, 0, 0), ME);
  await step(1);
  const now = await page.evaluate(() => Date.now());
  await feed(page, snap([
    creature('thistlehound:3', ME.x + 3, ME.z, { dna }),
    // walking 10 m east over 10 s, started 5 s ago: halfway
    creature('puffhopper:1', ME.x - 10, ME.z - 4, { mode: 'wander', motion: { x: ME.x - 10, z: ME.z - 4, alt: 0, rotY: 1.57, tx: ME.x, tz: ME.z - 4, t0: now - 5000, t1: now + 5000 } }),
  ], now));
  await expect.poll(async () => (await wild(page)).every((w) => w.built), { timeout: 20000 }).toBe(true);
  await step(60);
  const w = await wild(page);
  expect(w.map((c) => c.id).sort()).toEqual(['puffhopper:1', 'thistlehound:3']);
  const hopper = w.find((c) => c.id === 'puffhopper:1');
  expect(Math.abs(hopper.x - (ME.x - 5))).toBeLessThan(1); // halfway along its walk
  expect(hopper.clip).toBe('hop'); // wander, for a hopper
  expect(w.find((c) => c.id === 'thistlehound:3').clip).toBe('idle'); // idle, for a hexapod (visuals' clipForMode)
  // a snap from the broadcast (no creatures) changes nothing; an unknown species is skipped, not an error
  await feed(page, { type: 'snap', v: 1, seq: 3, tick: 2, players: [], npcs: [] });
  await feed(page, { type: 'creatures', v: 1, seq: 4, serverTime: now, creatures: [creature('notacreature:1', ME.x, ME.z)] });
  await step(5);
  expect((await wild(page)).length).toBe(2);
  expect(errors).toEqual([]);
});

test('gone: hunted fades out in 0.9 s and is removed; left takes 1.5 s', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await page.evaluate(({ x, z }) => __h.set(x, z, 0, 0), ME);
  await step(1);
  const now = await page.evaluate(() => Date.now());
  await feed(page, snap([creature('thistlehound:3', ME.x + 3, ME.z, { dna }), creature('capcrab:2', ME.x - 3, ME.z)], now));
  await expect.poll(async () => (await wild(page)).every((w) => w.built), { timeout: 20000 }).toBe(true);
  await feed(page, { type: 'gone', v: 1, seq: 5, gone: [{ id: 'thistlehound:3', why: 'hunted' }, { id: 'capcrab:2', why: 'left' }] });
  await step(30); // 0.5 s
  let w = await wild(page);
  expect(w.find((c) => c.id === 'thistlehound:3')).toMatchObject({ gone: 'hunted', clip: 'curl' }); // visuals' gone clip
  expect(w.find((c) => c.id === 'thistlehound:3').opacity).toBeLessThan(0.6);
  await step(30); // 1 s: the hunted one is gone, the one that left still fading
  w = await wild(page);
  expect(w.map((c) => c.id)).toEqual(['capcrab:2']);
  await step(40);
  expect(await wild(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('A → Hunt the thistlehound: only with the knife and within reach; asks the server; shows what happened', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await page.evaluate(({ x, z }) => __h.set(x, z, 0, 0), ME);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const now = await page.evaluate(() => Date.now());
  await feed(page, snap([creature('thistlehound:3', ME.x + 1.5, ME.z, { dna })], now));
  await step(30);
  const menu = async () => {
    await page.keyboard.press('KeyA');
    const t = await page.locator('#actions button span').allTextContents();
    await page.keyboard.press('KeyA');
    return t;
  };
  expect(await menu()).not.toContain('Hunt the thistlehound'); // no knife yet
  await page.evaluate(() => __h.setInventory({ capacity: 16, items: [{ item: 'knife', qty: 1 }] }));
  expect(await menu()).toContain('Hunt the thistlehound');
  await page.evaluate(({ x, z }) => __h.set(x - 2, z, 0, 0), ME); // 4 m away: out of reach
  await step(1);
  expect(await menu()).not.toContain('Hunt the thistlehound');
  await page.evaluate(({ x, z }) => __h.set(x, z, 0, 0), ME);
  await step(1);
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Hunt the thistlehound' }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'hunt', creatureId: 'thistlehound:3' }]);
  // the server's refusal, plainly
  await feed(page, { type: 'error', v: 1, seq: 6, code: 'act_refused', replyTo: 'act1', reason: 'it got away' });
  expect((await page.evaluate(() => __h.survival())).notes.at(-1)).toBe('It got away.');
  // or what happened: caught, what you got, and a little surer (never a number)
  await feed(page, {
    type: 'survival', v: 1, seq: 7, replyTo: 'act1',
    events: [
      { kind: 'hunted', species: 'thistlehound', individualId: 3 },
      { kind: 'found', items: [{ item: 'knife', qty: 1 }] },
      { kind: 'xp', skill: 'hunting', xp: 12, level: 2, levelUp: true },
    ],
  });
  const notes = (await page.evaluate(() => __h.survival())).notes;
  expect(notes).toEqual(expect.arrayContaining(['You caught the thistlehound.', 'Your hands are surer at hunting now.']));
  expect(notes.join(' ')).not.toMatch(/\d+ ?xp|level/i);
  expect(errors).toEqual([]);
});

test('only species the server lets you hunt are offered: a lampwing beside you is not', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await page.evaluate(({ x, z }) => __h.set(x, z, 0, 0), ME);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() => __h.setInventory({ capacity: 16, items: [{ item: 'knife', qty: 1 }] }));
  const now = await page.evaluate(() => Date.now());
  // the lampwing is nearer; the thistlehound is still within reach
  await feed(page, snap([creature('lampwing:1', ME.x + 1, ME.z, { dna }), creature('thistlehound:3', ME.x + 2, ME.z, { dna })], now));
  await step(30);
  await page.keyboard.press('KeyA');
  const t = await page.locator('#actions button span').allTextContents();
  expect(t).not.toContain('Hunt the lampwing');
  expect(t).toContain('Hunt the thistlehound');
  expect(errors).toEqual([]);
});

test('solo: no creatures from the server, no Hunt', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(5);
  expect(await wild(page)).toEqual([]);
  expect(errors).toEqual([]);
});

// The town project's set dressing (src/world/eventSets.ts): from the server's `townEvents`, the lantern evening's poles,
// strings and crate stand from the morning of the day, the floated lanterns go down the river in its last minutes, the
// reading circle's seats and pages are out on its days, and its stone is always there (and solid, even with
// ?props=old).
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const state = (page) => page.evaluate(() => __h.eventSets());
const of = (all, kind) => all.find((s) => s.kind === kind);
const online = async (page) => {
  await page.evaluate(() => __h.fakeOnline());
  await page.evaluate(() =>
    __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs: [] }),
  );
};
const send = (page, events) =>
  page.evaluate((events) => __h.net({ type: 'townEvents', v: 1, seq: 2, events }), events);
const event = (kind, place, x, z, state, setupAt, startsAt, endsAt) => ({
  id: `ev-${kind}`, kind, name: kind, placeId: place, x, z, session: 1, of: 1, setupAt, startsAt, endsAt, state,
});
const H = 3_600_000;

test('nothing but the reading stone until an event is on', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  const all = await state(page);
  expect(all.map((s) => s.kind).sort()).toEqual(['lantern-evening', 'reading-circle']);
  for (const s of all) {
    expect(s.phases).toEqual(['always']);
    for (const p of s.pieces)
      expect(p.shown, `${s.kind} ${p.id}`).toBe(p.id === 'stone' || p.model.startsWith('palm-small'));
    expect(s.floating).toBe(0);
    expect(s.lights).toBe(0);
  }
  // the stone and the palms are Astra's (Batch 9), at three levels
  for (const p of of(all, 'reading-circle').pieces.filter((q) => q.id === 'stone' || q.model.startsWith('palm-small')))
    expect([p.id, p.drawn, p.astra]).toEqual([p.id, true, true]);
  const lods = await page.evaluate(() => {
    const out = [];
    __h.scene.getObjectByName('event-sets').traverse((o) => o.isLOD && o.name.startsWith('eventProp:') && out.push(o.levels.length));
    return out;
  });
  expect(lods.length).toBeGreaterThan(0);
  expect(lods.every((n) => n === 3)).toBe(true);
  expect(errors).toEqual([]);
});

test('the lantern evening: set up on the day, lanterns floated at the end, all gone when it is over', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await online(page);
  const now = await page.evaluate(() => Date.now());
  await send(page, [event('lantern-evening', 'cooking-fire', -15.5, 97, 'announced', now - H, now + 5 * H, now + 7 * H)]);
  await step(2);
  let s = of(await state(page), 'lantern-evening');
  expect(s.phases.sort()).toEqual(['always', 'setup']);
  expect(s.pieces.every((p) => p.shown && p.drawn)).toBe(true);
  // her poles and crate
  expect(s.pieces.filter((p) => p.astra).map((p) => p.model).sort()).toEqual([
    'lantern-crate',
    'lantern-pole',
    'lantern-pole',
    'lantern-pole',
    'lantern-pole',
    'lantern-pole',
  ]);
  expect(s.lights).toBe(1);
  expect(s.floating).toBe(0);
  // ten minutes from the end: the lanterns are on the river
  await send(page, [event('lantern-evening', 'cooking-fire', -15.5, 97, 'happening', now - H, now - H / 2, now + 10 * 60_000)]);
  await step(2);
  s = of(await state(page), 'lantern-evening');
  expect(s.phases.sort()).toEqual(['always', 'live', 'setup']);
  expect(s.float).toBeGreaterThan(0.4);
  expect(s.floating).toBe(14);
  expect(s.lights).toBe(2);
  expect(await page.evaluate(() => __h.scene.getObjectByName('event-float:lantern-evening').visible)).toBe(true);
  await send(page, [event('lantern-evening', 'cooking-fire', -15.5, 97, 'done', now - H, now - H / 2, now - 60_000)]);
  await step(2);
  s = of(await state(page), 'lantern-evening');
  expect(s.phases).toEqual(['always']);
  expect(s.pieces.some((p) => p.shown)).toBe(false);
  expect(s.floating).toBe(0);
  expect(s.lights).toBe(0);
  expect(errors).toEqual([]);
});

test('the reading circle: its seats (the tent kit’s stools and mats) and pages are out on the day', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(2);
  await online(page);
  const now = await page.evaluate(() => Date.now());
  await send(page, [event('reading-circle', 'reading-circle', -21.1, 112.2, 'announced', now - H, now + H, now + 2.5 * H)]);
  await expect
    .poll(async () => {
      await step(1);
      return of(await state(page), 'reading-circle').pieces.filter((p) => p.shown && p.drawn).length;
    }, { timeout: 20_000 })
    .toBe(14); // the stone, three palms, pages, seven seats, two lanterns
  expect(of(await state(page), 'lantern-evening').phases).toEqual(['always']);
  expect(errors).toEqual([]);
});

test('?props=old: no set dressing drawn, and the reading stone and palms stay solid', async ({ page }) => {
  const { errors, step } = await openGame(page, '&props=old');
  await step(2);
  expect(await page.evaluate(() => !!__h.scene.getObjectByName('event-sets'))).toBe(false);
  const cols = await page.evaluate(() => __h.colliders());
  expect(cols.some((c) => Math.abs(c.x + 21.1) < 0.01 && Math.abs(c.z - 112.2) < 0.01 && Math.abs(c.r - 0.55) < 0.01)).toBe(true);
  // and the palms' trunks
  expect(cols.filter((c) => (c.r === 0.42 || c.r === 0.51) && Math.hypot(c.x + 21.1, c.z - 112.2) < 5)).toHaveLength(3);
  expect(errors).toEqual([]);
});

// The map (M, CLAUDE.md §3; src/ui/map.ts): whole from the start, with the named places, you and which way you face,
// the town's NPCs and other settlers online; solo only you and the places. Closes on M, Esc, or a click outside.
// Sound moved to N.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const PLACES = JSON.parse(readFileSync(new URL('../../content/world/places.json', import.meta.url), 'utf8')).places;
const map = (page) => page.evaluate(() => __h.map());

test('M opens the whole map with every named place and you; M closes it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map')).toBeVisible();
  await expect(page.locator('#map .map-image')).toHaveJSProperty('complete', true);
  expect(await page.locator('#map .map-image').evaluate((i) => i.naturalWidth)).toBe(720);
  const m = await map(page);
  expect(m.places).toEqual(PLACES.map((p) => p.name));
  expect(m.marks).toEqual([]); // solo: nobody else
  // place names only on hover (Azia)
  await expect(page.locator('#map .map-place .lbl:visible')).toHaveCount(0);
  await page.locator('#map .map-place[data-place="goblin-plaza"]').hover();
  await expect(page.locator('#map .map-place .lbl:visible')).toHaveText(['The goblin plaza']);
  // you, where you stand (x right, z up the image) and facing where you face
  const exp = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z, yaw: __h.yaw() }));
  expect(parseFloat(m.you.left)).toBeCloseTo(((exp.x + 60) / 120) * 100, 3);
  expect(parseFloat(m.you.top)).toBeCloseTo(((150 - exp.z) / 180) * 100, 3);
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('none');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map')).toBeHidden();
  expect(await page.evaluate(() => __h.ui())).toBe('none');
  expect(errors).toEqual([]);
});

test('the arrow points where you face: −z is down the image, +z up, +x right', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  const deg = async (yaw) => {
    await page.evaluate((yaw) => __h.set(__h.P.x, __h.P.z, yaw, 0), yaw);
    await page.keyboard.press('KeyM');
    const t = (await map(page)).you.transform;
    await page.keyboard.press('KeyM');
    return Math.round(((parseFloat(t.match(/rotate\((-?[\d.e-]+)deg\)/)[1]) % 360) + 360) % 360);
  };
  expect(await deg(0)).toBe(180); // yaw 0 walks toward −z: down the image
  expect(await deg(Math.PI)).toBe(0); // toward +z: up
  expect(await deg(-Math.PI / 2)).toBe(90); // toward +x: right
});

test('online: the town NPCs and other settlers are on it; Esc and a click outside close it', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  await page.evaluate(() =>
    __h.net({
      type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false,
      players: [{ id: 'p_me', name: 'Me', x: 0, y: 0, z: 100, rotY: 0 }, { id: 'p2', name: 'Bramble <b>x</b>', x: 3, y: 0, z: 101, rotY: 0 }],
      npcs: [{ id: 'hank', name: 'Hank Walden', x: 10, y: 0, z: 92, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }],
    }),
  );
  await step(5);
  await page.keyboard.press('KeyM');
  expect((await map(page)).marks).toEqual([
    { kind: 'npc', name: 'Hank Walden' },
    { kind: 'player', name: 'Bramble <b>x</b>' },
  ]);
  await expect(page.locator('#map b')).toHaveCount(0); // names are text
  // the town is crowded on the map: no two visible names overlap, and the world's own name labels hide behind it
  await step(1);
  const overlaps = await page.evaluate(() => {
    const r = [...document.querySelectorAll('#map .lbl')].filter((e) => e.getClientRects().length > 0).map((e) => e.getBoundingClientRect());
    let n = 0;
    for (let i = 0; i < r.length; i++)
      for (let j = i + 1; j < r.length; j++)
        if (r[i].left < r[j].right && r[j].left < r[i].right && r[i].top < r[j].bottom && r[j].top < r[i].bottom) n++;
    return { n, shown: r.length };
  });
  expect(overlaps.n).toBe(0);
  expect(overlaps.shown).toBe(2); // the two people; place names show only on hover
  await expect(page.locator('#settlerNames .settler-name:not([hidden])')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map')).toBeHidden();
  await page.keyboard.press('KeyM');
  // a click on the painted sheet keeps it open; one outside it closes it
  const sheet = await page.locator('#map .map-sheet').boundingBox();
  await page.mouse.click(sheet.x + sheet.width / 2, sheet.y + sheet.height / 2);
  await expect(page.locator('#map')).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(page.locator('#map')).toBeHidden();
});

test('town-wide: far settlers and NPCs, your own tent only (claim, then tent), and it follows the snapshots while open', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const npc = (x, z) => ({ id: 'hank', name: 'Hank Walden', x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
  const far = (x, z) => ({ id: 'p2', name: 'Bramble', x, y: 0, z, rotY: 0 });
  await page.evaluate(
    ([a, b]) =>
      __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false,
        players: [{ id: 'p_me', name: 'Me', x: 0, y: 0, z: 100, rotY: 0 }, a], npcs: [b] }),
    [far(-20, 20), npc(10, 40)],
  );
  const camp = (playerId, name, over) => ({ playerId, name, ...over });
  const spot = { shape: 'dome', colour: 'moss' };
  await page.evaluate(
    (c) => __h.net({ type: 'camps', v: 1, seq: 2, camps: c }),
    [camp('p_me', 'Me', { claim: { x: -12, z: 108, ...spot, standsAt: Date.now() + 3600_000 } }), camp('p2', 'Bramble', { tent: { x: -30, z: 30, ...spot } })],
  );
  await step(5);
  await page.keyboard.press('KeyM');
  expect((await map(page)).marks).toEqual([
    { kind: 'tent', name: 'Your tent' },
    { kind: 'npc', name: 'Hank Walden' },
    { kind: 'player', name: 'Bramble' },
  ]);
  const at = (name) => page.evaluate((n) => {
    const m = [...document.querySelectorAll('#map .map-mark')].find((e) => e.querySelector('.lbl')?.textContent === n);
    return m ? [m.style.left, m.style.top] : null;
  }, name);
  const before = await at('Bramble');
  await page.evaluate(
    ([a, b]) => __h.net({ type: 'snap', v: 1, seq: 3, tick: 1, players: [a], npcs: [b] }),
    [far(-60, 60), npc(10, 40)],
  );
  await step(40);
  expect(await at('Bramble')).not.toEqual(before);
  // the tent stands: still one mark, yours
  await page.evaluate(
    (c) => __h.net({ type: 'camps', v: 1, seq: 4, camps: c }),
    [camp('p_me', 'Me', { tent: { x: -12, z: 108, ...spot } }), camp('p2', 'Bramble', { tent: { x: -30, z: 30, ...spot } })],
  );
  await step(5);
  expect((await map(page)).marks.filter((m) => m.kind === 'tent')).toEqual([{ kind: 'tent', name: 'Your tent' }]);
  expect(errors).toEqual([]);
});

test('N toggles sound now; M no longer does', async ({ page }) => {
  const { step } = await openGame(page);
  await step(1);
  const on = () => page.evaluate(() => document.querySelector('#snd').textContent);
  // the button names what it will do next ("Sound off" while on), so compare two presses
  await page.keyboard.press('KeyN');
  const a = await on();
  await page.keyboard.press('KeyM');
  await page.keyboard.press('KeyM');
  expect(await on()).toBe(a);
  await page.keyboard.press('KeyN');
  expect(await on()).not.toBe(a);
  await expect(page.locator('#keys')).toContainText('M for the map · N for sound');
});

test("the world's things: bridges named on hover, the plank bridge broken (then mended); townsfolk's tents once they're here; caves", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.keyboard.press('KeyM');
  let m = await map(page);
  expect(m.things).toEqual([
    { kind: 'bridge', name: 'The fallen mushroom stem' },
    { kind: 'bridge broken', name: 'The goblin plank bridge (broken)' },
    { kind: 'bridge', name: 'The root arch' },
    // the world's three cave mouths (content/world/caves.json, set by src/world/village.ts)
    { kind: 'cave', name: 'A goblin cave' },
    { kind: 'cave', name: 'A goblin cave' },
    { kind: 'cave', name: 'A goblin cave' },
  ]);
  expect(m.marks).toEqual([]); // solo: no townsfolk, so no townsfolk's tents
  // named on hover only
  await expect(page.locator('#map .map-things .lbl:visible')).toHaveCount(0);
  await page.locator('#map .map-mark.bridge.broken').hover();
  await expect(page.locator('#map .map-things .lbl:visible')).toHaveText(['The goblin plank bridge (broken)']);
  // Hank mends it (the world tells the map)
  await page.evaluate(() => __h.mapBridge('b2-planks', 'whole'));
  expect((await map(page)).things[1]).toEqual({ kind: 'bridge', name: 'The goblin plank bridge' });
  // the goblins' caves, when the world has them
  await page.evaluate(() => __h.mapCaves([{ id: 'c1', x: 44, z: 62 }, { id: 'c2', x: 40, z: 70 }]));
  expect((await map(page)).things.filter((t) => t.kind === 'cave')).toHaveLength(2);
  await page.keyboard.press('KeyM');
  // online: Bernardo is here, Augie not yet: only Bernardo's tent; Augie's appears when he arrives
  const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
  const welcome = (npcs) => ({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs });
  await page.evaluate((m) => __h.net(m), welcome([npc('bernardo', 'Bernardo Soares', -10, 96)]));
  await step(5);
  await page.keyboard.press('KeyM');
  expect((await map(page)).marks.filter((t) => t.kind === 'npc-tent')).toEqual([{ kind: 'npc-tent', name: "Bernardo's tent" }]);
  await page.evaluate((m) => __h.net({ ...m, type: 'snap', seq: 2 }), welcome([npc('bernardo', 'Bernardo Soares', -10, 96), npc('augie', 'Augie Obscura', 14, -30)]));
  await step(20); // the open map redraws a few times a second
  expect((await map(page)).marks.filter((t) => t.kind === 'npc-tent').map((t) => t.name)).toEqual(["Bernardo's tent", "Augie's tent"]);
  // their names show on hover only, like places
  await expect(page.locator('#map .map-mark.npc-tent .lbl:visible')).toHaveCount(0);
  expect(errors).toEqual([]);
});

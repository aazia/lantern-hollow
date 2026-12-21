// Being a ghost (survival.md §16.6, backend1's #257), without a server: __h.net feeds what the server would send.
// The words are characters' (content/cast/near-death/words.json); progress is never shown as a number.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { openGame } from './helpers.mjs';

const WORDS = JSON.parse(readFileSync(new URL('../../content/cast/near-death/words.json', import.meta.url), 'utf8'));

const DAY = 86_400_000;
const welcome = (players = []) => ({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players, npcs: [] });
const ghostMsg = (over) => ({ type: 'ghost', v: 1, seq: 0, state: 'ghost', ...over });
const feed = (page, m) => page.evaluate((m) => __h.net(m), m);
const ghost = (page) => page.evaluate(() => __h.ghost());
const menu = (page) => page.locator('#actions button span:nth-child(2)').allTextContents();

test('dying: a quiet card, then the pale world, the days left, and A offers only Reach for it', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome());
  await feed(page, ghostMsg({ cause: 'starved', diedAt: Date.now(), msLeft: 5 * DAY - 1000, progress: 0, step: 'touch' }));
  const s = await ghost(page);
  expect(s.ghost).toBe(true);
  expect(s.card[0]).toBe('You died here.');
  // the cause's own words (characters' deathBy.starved) when present, else the plain death words
  const want = WORDS.deathBy?.starved ?? WORDS.death;
  expect(s.card[0]).toBe(want.title);
  expect(s.card[1]).toBe(want.text);
  expect(s.card[1]).toMatch(/Your body is gone\. You are still here\.$/);
  expect(s.card[2]).toContain('5 days');
  // the look comes on (drawn by the render, src/render/ghost-post.ts)
  expect(await page.evaluate(() => window.__h.ghostLook())).toMatchObject({ on: true, progress: 0 });
  // the cursor stays visible over the card (CLAUDE.md §3)
  expect(await page.locator('#ghostCard').evaluate((e) => getComputedStyle(e).cursor)).not.toBe('none');
  await page.waitForTimeout(450);
  await page.mouse.click(10, 10);
  expect((await ghost(page)).card).toBeNull();
  expect((await ghost(page)).line).toMatch(/^5 days/);
  await page.keyboard.press('KeyA');
  expect(await menu(page)).toEqual(['Reach for it']);
  await page.locator('#actions button', { hasText: 'Reach for it' }).click();
  expect((await page.evaluate(() => __h.sent())).act).toEqual([{ type: 'reach' }]);
  expect(errors).toEqual([]);
});

test('reaching: a new step says its words; progress only brightens the glow, and no number is shown', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome());
  // arriving as a ghost (died two days ago): no card
  await feed(page, ghostMsg({ cause: 'starved', diedAt: Date.now() - 2 * DAY, msLeft: 3 * DAY - 5000, progress: 0.1, step: 'touch' }));
  expect((await ghost(page)).card).toBeNull();
  const g0 = Number((await ghost(page)).glow);
  await feed(page, ghostMsg({ replyTo: 'act1', msLeft: 3 * DAY - 9000, progress: 0.4, step: 'nudge', stepUp: true }));
  expect((await page.evaluate(() => __h.notes())).at(-1)).toBe('It moved. You moved it.');
  const g1 = Number((await ghost(page)).glow);
  expect(g1).toBeGreaterThan(g0);
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/0\.4|40\s?%/);
  // the last day
  await feed(page, ghostMsg({ msLeft: DAY / 2, lastDay: true, progress: 0.5, step: 'nudge' }));
  expect((await ghost(page)).line).toBe('One day left.');
  expect(errors).toEqual([]);
});

test("as a ghost an NPC that can't hear you says so in the talk box; other ghosts shimmer; returning clears it all", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await feed(page, {
    ...welcome([{ id: 'p2', name: 'Bramble', x: me.x + 3, y: 0, z: me.z - 3, rotY: 0, ghost: true }]),
    npcs: [{ id: 'hank', name: 'Hank Walden', x: me.x, y: 0, z: me.z - 2, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }],
  });
  await step(30);
  expect(await page.evaluate(() => __h.ghosts())).toEqual(['p2']);
  await feed(page, ghostMsg({ diedAt: Date.now() - DAY, msLeft: 4 * DAY, progress: 0.2, step: 'touch' }));
  await page.keyboard.press('Space');
  await page.locator('#npcTalk input').fill('Hank?');
  await page.keyboard.press('Enter');
  await feed(page, { type: 'error', v: 1, seq: 0, code: 'ghost', replyTo: 'm1' });
  expect((await page.evaluate(() => __h.talk())).lines.at(-1)).toMatch(/^Hank Walden /);
  await page.keyboard.press('Escape');
  // back in your body
  await feed(page, ghostMsg({ state: 'returned' }));
  const s = await ghost(page);
  expect(s.ghost).toBe(false);
  expect(s.line).toBeNull();
  expect(s.card).toEqual([
    "You're back in your body.",
    "It aches. It's yours. Some of what you knew has slipped away; it will come back with use.",
    'Be careful for a while. If you die again soon, it will be the last time.',
  ]);
  expect((await page.evaluate(() => window.__h.ghostLook())).on).toBe(false);
  await page.waitForTimeout(450);
  await page.keyboard.press('KeyX');
  expect((await ghost(page)).card).toBeNull();
  await page.keyboard.press('KeyA');
  expect(await menu(page)).not.toContain('Reach for it');
  // Bramble comes back too
  await feed(page, { type: 'snap', v: 1, seq: 2, tick: 1, players: [{ id: 'p2', name: 'Bramble', x: me.x + 3, y: 0, z: me.z - 3, rotY: 0 }], npcs: [] });
  await step(2);
  expect(await page.evaluate(() => __h.ghosts())).toEqual([]);
  expect(errors).toEqual([]);
});

test('a ghost walks through a tree; alive, the same walk stops at its trunk (Azia)', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  await feed(page, welcome());
  // the nearest big trunk to where you are, approached from the side you're on
  const setUp = () =>
    page.evaluate(() => {
      const { x, z } = __h.P;
      const c = __h
        .colliders()
        .filter((k) => k.kind === 'circle' && k.r >= 1 && k.r <= 2 && k.y0 === undefined) // trunk-sized: crossable in the walk
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
      const d = Math.hypot(x - c.x, z - c.z) || 1;
      const dx = (x - c.x) / d,
        dz = (z - c.z) / d;
      __h.set(c.x + dx * (c.r + 1.2), c.z + dz * (c.r + 1.2), Math.atan2(dx, dz), 0);
      return c;
    });
  /** Walk forward ~2 s; the closest you came to the trunk's centre. */
  const walk = async (c) => {
    let closest = Infinity;
    await page.keyboard.down('ArrowUp');
    for (let k = 0; k < 40; k++) {
      await step(3);
      const p = await page.evaluate(() => ({ x: __h.P.x, z: __h.P.z }));
      closest = Math.min(closest, Math.hypot(p.x - c.x, p.z - c.z));
    }
    await page.keyboard.up('ArrowUp');
    await step(30);
    return closest;
  };
  const c = await setUp();
  expect(await walk(c)).toBeGreaterThan(c.r + 0.25); // alive: stopped at the bark
  await feed(page, ghostMsg({ diedAt: Date.now() - DAY, msLeft: 4 * DAY }));
  await setUp();
  expect(await walk(c)).toBeLessThan(c.r / 2); // a ghost: straight through
  expect(errors).toEqual([]);
});

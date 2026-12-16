// Overhearing the town (npcs.md §5.5): two NPCs talking near you show their lines as bubbles, one at a time, in order,
// paced by the server's gap, and they turn to face each other. __h.net feeds what the server would send.
import { test, expect } from '@playwright/test';
import { openGame } from './helpers.mjs';

const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
const line = (i, npcId, toNpcId, text, over = {}) => ({
  type: 'npcLine', v: 1, seq: 20 + i, talkId: 't1', npcId, toNpcId, text, i, n: 3, gapMs: 2000, ambient: false, ...over,
});

test('two NPCs talking near you: their lines come one at a time, in order, and they face each other', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  const me = await page.evaluate(() => {
    const { x, z } = __h.P;
    __h.set(x, z, 0, 0);
    return { x, z };
  });
  await page.evaluate(
    ({ me, npcs }) =>
      __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs }),
    { me, npcs: [npc('hank', 'Hank Walden', me.x - 1.5, me.z - 5), npc('simone', 'Simone de Bouquet', me.x + 1.5, me.z - 5)] },
  );
  await step(60);
  // the server sends the whole exchange at once, out of order even
  for (const m of [
    line(2, 'hank', 'simone', 'Then mend it yourself.'),
    line(0, 'hank', 'simone', 'Your net is torn <b>again</b>.'),
    line(1, 'simone', 'hank', 'It tore because you borrowed it.'),
  ])
    await page.evaluate((m) => __h.net(m), m);
  const shown = () => page.locator('#bubbles .bubble.npc').allTextContents();
  await step(1);
  expect(await shown()).toEqual(['Hank WaldenYour net is torn <b>again</b>.']); // text, never HTML (§15)
  await step(100); // 1.7 s: not yet
  expect(await shown()).toHaveLength(1);
  await step(30); // past 2 s
  expect((await shown()).at(-1)).toBe('Simone de BouquetIt tore because you borrowed it.');
  await step(120);
  expect((await shown()).at(-1)).toBe('Hank WaldenThen mend it yourself.');
  expect(await page.evaluate(() => __h.overheard())).toBe(0);
  // they turned to face each other: Hank (west) faces east, Simone (east) faces west
  const folk = await page.evaluate(() => __h.townsfolk());
  const rot = Object.fromEntries(folk.map((t) => [t.id, t.rotY]));
  expect(Math.sin(rot.hank)).toBeGreaterThan(0.9);
  expect(Math.sin(rot.simone)).toBeLessThan(-0.9);
  // the bubbles' names are in the town's gold, not a player's colour
  expect(await page.locator('#bubbles .bubble.npc b').first().evaluate((b) => getComputedStyle(b).color)).toBe('rgb(255, 211, 138)');
  expect(errors).toEqual([]);
});

test('a line from an NPC who is not in sight is skipped quietly', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  await page.evaluate((m) => __h.net(m), line(0, 'lune', 'augie', 'The moths are early.'));
  await step(5);
  expect(await page.locator('#bubbles .bubble.npc').count()).toBe(0);
  expect(await page.evaluate(() => __h.overheard())).toBe(0);
  expect(errors).toEqual([]);
});

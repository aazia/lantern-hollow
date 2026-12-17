// The goblins live in caves (CLAUDE.md §9, survival.md §16.11; decisions/2026-12-16-visuals-caves.md): the three
// mouths stand on the right bank, goblins still carry lanterns, and the two carriers go home into the dark and come
// back out. Players can climb a mouth's steps to its sill but not past the threshold.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { openGame } from './helpers.mjs';

const mouths = JSON.parse(fs.readFileSync(new URL('../../content/world/caves.json', import.meta.url), 'utf8')).mouths;

test('goblins with lanterns; the carriers go into a cave, vanish, and come back out', async ({ page }) => {
  test.setTimeout(240_000);
  const { errors, step } = await openGame(page);
  await step(1);
  const g0 = await page.evaluate(() => __h.goblins());
  expect(g0.filter((g) => g.lantern).length).toBeGreaterThan(0);
  expect(g0.filter((g) => g.caves).length).toBe(2);
  // walk the world on until each carrier has been home and come out again (a lap is a minute or two of game time)
  const seen = { home: 0, back: 0 };
  for (let s = 0; s < 400 && !(seen.home && seen.back); s++) {
    await step(60);
    const gs = await page.evaluate(() => __h.goblins().filter((g) => g.caves));
    for (const g of gs) {
      if (g.visit === 'home') {
        seen.home++;
        expect(g.visible).toBe(false);
        // at home: in the dark past a threshold
        expect(Math.min(...mouths.map((m) => Math.hypot(m.x - g.x, m.z - g.z)))).toBeLessThan(1.5);
        // and out of reach: no one to talk to in the dark
        const talk = await page.evaluate(() => __h.people().filter((w) => w.kind === 'Goblin'));
        expect(talk.some((w) => Math.hypot(w.x - g.x, w.z - g.z) < 0.01)).toBe(false);
      } else expect(g.visible).toBe(true);
      if (seen.home && g.visit === 'out') seen.back++;
    }
  }
  expect(seen.home).toBeGreaterThan(0);
  expect(seen.back).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("you can climb a mouth's steps to its sill, and the threshold stops you", async ({ page }) => {
  const { errors, step } = await openGame(page);
  await step(1);
  for (const m of mouths) {
    const fx = Math.sin(m.yaw),
      fz = Math.cos(m.yaw);
    // start 7 m out on the mouth's axis, facing it, and walk in
    await page.evaluate(({ x, z, yaw }) => __h.set(x, z, yaw, 0), { x: m.x + fx * 7, z: m.z + fz * 7, yaw: m.yaw });
    await page.keyboard.down('ArrowUp');
    await step(60 * 9);
    await page.keyboard.up('ArrowUp');
    await step(5);
    const p = await page.evaluate(() => ({ x: __h.P.x, y: __h.P.y, z: __h.P.z }));
    const lz = (p.x - m.x) * fx + (p.z - m.z) * fz;
    expect(lz, m.id).toBeGreaterThan(-0.3); // never past the threshold
    expect(lz, m.id).toBeLessThan(1.3); // up on the sill
    expect(p.y, m.id).toBeGreaterThan(await page.evaluate(({ x, z }) => __h.H(x, z), p)); // standing on stone
  }
  expect(errors).toEqual([]);
});

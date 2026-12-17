// Group talk live (multiplayer.md §12, #468/#471): Fern talks with Hank, Moss walks up and joins; each sees the other's
// lines and Hank's answers; when Moss closes the box (Esc: talkLeave), Fern hears so at once, Moss still standing there. Approach as in npc-talk.spec.ts.
import { expect, test, type Page } from '@playwright/test';

type H = {
  P: { x: number; z: number };
  set(x: number, z: number, yaw: number, pitch: number): void;
  pushMove(): void;
  townsfolk(): { id: string; name: string; x: number; z: number; tx: number; tz: number }[];
  talk(): { open: boolean; lines: string[] };
  step(dt: number, draw: boolean): void;
};
const h = (p: Page) => p.evaluate.bind(p);

async function openAs(page: Page, name: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/index.html?shot&as=${encodeURIComponent(name)}`);
  await page.waitForFunction(() => (window as unknown as { __ready?: number }).__ready === 1, null, {
    timeout: 240000,
  });
  await expect(page.locator('#netStatus')).toHaveText('Online', { timeout: 30000 });
  return errors;
}

async function approach(page: Page): Promise<void> {
  let unreachableSince = 0;
  let d = 99;
  // retried if another NPC wanders within reach by the time you face Hank
  for (let attempt = 0; ; attempt++) {
    for (;;) {
      d = await page.evaluate(() => {
        const H = (window as unknown as { __h: H }).__h;
        const hank = H.townsfolk().find((t) => t.id === 'hank');
        if (!hank) return 99;
        const me = { x: H.P.x, z: H.P.z };
        let spot: { x: number; z: number } | null = null;
        let best = Infinity;
        for (const r of [1.3, 1.8, 2.3])
          for (let k = 0; k < 12; k++) {
            const x = hank.tx + Math.cos((k / 12) * Math.PI * 2) * r,
              z = hank.tz + Math.sin((k / 12) * Math.PI * 2) * r;
            H.set(x, z, 0, 0);
            H.step(1 / 60, false);
            const pushed = Math.hypot(H.P.x - x, H.P.z - z);
            const far = Math.hypot(x - me.x, z - me.z);
            // nobody else within reach of this spot, now or where they're heading: Space must find Hank
            const alone = H.townsfolk().every(
              (t) =>
                t.id === 'hank' || (Math.hypot(t.x - x, t.z - z) > 4 && Math.hypot(t.tx - x, t.tz - z) > 4),
            );
            if (pushed < 0.05 && alone && far < best) {
              best = far;
              spot = { x, z };
            }
          }
        H.set(me.x, me.z, 0, 0);
        if (!spot) return 98; // nowhere to stand near him right now
        const dx = spot.x - me.x,
          dz = spot.z - me.z,
          d = Math.hypot(dx, dz);
        const s = Math.min(d, 0.7);
        if (d > 0.01) H.set(me.x + (dx / d) * s, me.z + (dz / d) * s, 0, 0);
        H.pushMove();
        return d;
      });
      if (d < 0.05) break;
      if (d !== 98) unreachableSince = 0;
      else if (!unreachableSince) unreachableSince = Date.now();
      else if (Date.now() - unreachableSince > 90_000) {
        test.skip(
          true,
          "Hank's route is inside solid ground right now (routes.spec.ts KNOWN); nobody can reach him",
        );
      }
      await page.waitForTimeout(d === 98 ? 5000 : 100);
    }
    // let his drawn body catch up, standing still, then face him (yaw so that forward, (-sin, -cos), points at him)
    d = await page.evaluate(() => {
      const H = (window as unknown as { __h: H }).__h;
      for (let i = 0; i < 120; i++) H.step(1 / 60, false);
      const hank = H.townsfolk().find((t) => t.id === 'hank');
      if (!hank) return 99;
      const dx = hank.x - H.P.x,
        dz = hank.z - H.P.z;
      H.set(H.P.x, H.P.z, Math.atan2(-dx, -dz), 0);
      H.step(1 / 60, false);
      return Math.hypot(dx, dz);
    });
    const crowded = await page.evaluate(() => {
      const H = (window as unknown as { __h: H }).__h;
      return H.townsfolk().some((t) => t.id !== 'hank' && Math.hypot(t.x - H.P.x, t.z - H.P.z) < 4);
    });
    if (!crowded || attempt >= 5) break;
    await page.waitForTimeout(3000);
  }
  const where = await page.evaluate(() => {
    const H = (window as unknown as { __h: H & { ui(): string; mode?(): string } }).__h;
    return {
      d: 0,
      ui: H.ui(),
      P: [H.P.x, H.P.z],
      folk: H.townsfolk().map((t) => [t.id, Math.round(Math.hypot(t.x - H.P.x, t.z - H.P.z) * 10) / 10]),
    };
  });
  expect(d, `walked up to Hank: ${JSON.stringify({ ...where, d })}`).toBeLessThan(2.9);
}

type T = { talk(): { open: boolean; lines: string[]; group: string[] } };
const talk = (p: Page) => p.evaluate(() => (window as unknown as { __h: T }).__h.talk());

test('two settlers talk with Hank together', async ({ browser }) => {
  test.setTimeout(600_000);
  const a = await (await browser.newContext()).newPage();
  const ea = await openAs(a, 'Fern');
  const b = await (await browser.newContext()).newPage();
  const eb = await openAs(b, 'Moss');
  for (const p of [a, b])
    await expect.poll(() => h(p)(() => (window as unknown as { __h: H }).__h.townsfolk().map((t) => t.id))).toContain('hank');
  await approach(a);
  await a.keyboard.press('Space');
  await expect(a.locator('#npcTalk > b')).toHaveText('Hank Walden');
  await a.keyboard.type('What do you trap out here, along the river?');
  await a.keyboard.press('Enter');
  await expect.poll(async () => (await talk(a)).lines, { timeout: 30000 }).toEqual(expect.arrayContaining([expect.stringMatching(/^Hank Walden: ./)]));
  // Fern keeps typing so Hank holds still while Moss walks up
  const keep = setInterval(() => void a.locator('#npcTalk input').pressSequentially('m').catch(() => {}), 3000);
  await approach(b);
  await b.keyboard.press('Space');
  await expect(b.locator('#npcTalk > b')).toHaveText('Hank Walden');
  clearInterval(keep);
  await a.locator('#npcTalk input').fill('');
  await b.keyboard.type('Hello both. Is the water cold this time of year?');
  await b.keyboard.press('Enter');
  await expect.poll(async () => (await talk(b)).lines, { timeout: 30000 }).toEqual(expect.arrayContaining([expect.stringMatching(/^Hank Walden: ./)]));
  await expect.poll(async () => (await talk(b)).group, { timeout: 15000 }).toEqual(['Fern']);
  await expect(b.locator('#npcTalk .talk-with')).toHaveText('with Fern');
  await expect.poll(async () => (await talk(a)).lines, { timeout: 30000 }).toEqual(expect.arrayContaining(['Moss joins you.', 'Moss: Hello both. Is the water cold this time of year?', expect.stringMatching(/^Hank Walden: ./)]));
  await b.keyboard.press('Escape'); // Moss closes the box, still standing by: talkLeave (#487)
  await expect.poll(async () => (await talk(a)).lines, { timeout: 10000 }).toContain('Moss leaves.');
  expect([...ea, ...eb].filter((e) => !/WebSocket|net::/.test(e))).toEqual([]);
});

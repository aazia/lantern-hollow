// Talking with Hank in the real game against wrangler dev (mock AI): he is drawn where the server says, you walk up
// (at walking pace: the server checks), press Space, say something, and his answer comes back in the box.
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

test('walk up to Hank, press Space, say something, and he answers', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  const errors = await openAs(page, 'Fern');
  await expect
    .poll(() => h(page)(() => (window as unknown as { __h: H }).__h.townsfolk().map((t) => t.id)))
    .toContain('hank');

  // Walk at walking pace (the server checks the speed) in straight 0.7 m steps toward where Hank is heading. No game
  // frames run during the walk, so nothing in the way can push you off the line (his route depends on the real
  // clock, so whatever stands between you differs from run to run).
  let d = 99;
  for (let i = 0; i < 600; i++) {
    d = await page.evaluate(() => {
      const H = (window as unknown as { __h: H }).__h;
      const hank = H.townsfolk().find((t) => t.id === 'hank');
      if (!hank) return 99;
      const dx = hank.tx - H.P.x,
        dz = hank.tz - H.P.z,
        d = Math.hypot(dx, dz);
      const s = Math.min(Math.max(d - 1.4, 0), 0.7);
      H.set(H.P.x + (dx / d) * s, H.P.z + (dz / d) * s, Math.atan2(-dx, -dz), 0);
      H.pushMove();
      return d;
    });
    if (d < 1.6) break;
    await page.waitForTimeout(100);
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
  const where = await page.evaluate(() => {
    const H = (window as unknown as { __h: H & { ui(): string; mode?(): string } }).__h;
    return { d: 0, ui: H.ui(), P: [H.P.x, H.P.z], hank: H.townsfolk().find((t) => t.id === 'hank') };
  });
  expect(d, `walked up to Hank: ${JSON.stringify({ ...where, d })}`).toBeLessThan(2.5);
  await page.keyboard.press('Space');
  await expect(page.locator('#npcTalk'), JSON.stringify(where)).toBeVisible();
  await expect(page.locator('#npcTalk > b')).toHaveText('Hank Walden');
  await page.keyboard.type('What do you trap out here?');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => h(page)(() => (window as unknown as { __h: H }).__h.talk().lines), { timeout: 30000 })
    .toEqual(expect.arrayContaining([expect.stringMatching(/^Hank Walden: ./)]));
  expect(errors).toEqual([]);
  await page.context().close();
});

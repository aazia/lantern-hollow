// Chess in the real game against wrangler dev (docs/design/chess.md): walk to the Heartwood board, A → Play chess →
// Easy; the nearest townsperson comes over (an errand), the board opens; you move, the server checks it; on the NPC's
// turn your browser thinks for it and the server applies that too. Then Leave the board ends the game ('left').
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { planRoutes } from '../../src/sim/paths.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';

const BOARDS = JSON.parse(readFileSync('content/world/chess-boards.json', 'utf8')) as {
  boards: { heartwood: { x: number; z: number; rotY: number } };
};
const HW = BOARDS.boards.heartwood;

type H = {
  P: { x: number; z: number };
  set(x: number, z: number, yaw: number, pitch: number): void;
  pushMove(): void;
  step(dt: number, draw: boolean): void;
  board(): { open: boolean; picked: string | null; targets: string[]; status: string | null };
};

async function openAs(page: Page, name: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // played on the flat board (the 3D views have tests/e2e/chess3d.spec.mjs)
  await page.addInitScript(() => localStorage.setItem('lh_chess_view', 'flat'));
  await page.goto(`/index.html?shot&chess&as=${encodeURIComponent(name)}`);
  await page.waitForFunction(() => (window as unknown as { __ready?: number }).__ready === 1, null, {
    timeout: 240000,
  });
  await expect(page.locator('#netStatus')).toHaveText('Online', { timeout: 30000 });
  return errors;
}

/**
 * Walk (at walking pace: the server checks) to a spot, round the stems on the server's own path planner: a gap
 * narrower than you is a wall (#333), and a straight line can stall against a giant (#326's, at (0.8, 56.4)).
 * Re-planned from where you are every so often, in case the server or the game nudged you.
 */
async function walkTo(page: Page, to: { x: number; z: number }): Promise<void> {
  const here = () => page.evaluate(() => ({ ...(window as unknown as { __h: H }).__h.P }));
  let via: { x: number; z: number }[] = [];
  for (let i = 0; i < 600; i++) {
    const me = await here();
    if (Math.hypot(to.x - me.x, to.z - me.z) < 0.1) return;
    if (i % 40 === 0) via = [...(planRoutes([me, to], COLLIDERS, PLAYER_RADIUS).legs[0] ?? [])];
    while (via[0] && Math.hypot(via[0].x - me.x, via[0].z - me.z) < 0.3) via.shift();
    const next = via[0] ?? to;
    await page.evaluate((t) => {
      const H = (window as unknown as { __h: H }).__h;
      const dx = t.x - H.P.x,
        dz = t.z - H.P.z,
        d = Math.hypot(dx, dz);
      const s = Math.min(d, 0.5);
      if (d > 0.01) H.set(H.P.x + (dx / d) * s, H.P.z + (dz / d) * s, 0, 0);
      H.step(1 / 60, false);
      H.pushMove();
    }, next);
    await page.waitForTimeout(120);
  }
  throw new Error('could not walk to the board');
}

test('play Hank (or whoever is nearest) at Easy: both moves go through the server; leaving ends it', async ({
  page,
}) => {
  test.setTimeout(420_000);
  const errors = await openAs(page, 'Kip');
  await walkTo(page, { x: HW.x + 1.6 * Math.sin(HW.rotY), z: HW.z + 1.6 * Math.cos(HW.rotY) });
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Play chess' }).click();
  await expect(page.locator('#chessChoice')).toBeVisible();
  await page.locator('#chessChoice button[data-level="easy"]').click();
  await expect(page.locator('#chessBoard')).toBeVisible({ timeout: 15_000 });
  const foot = page.locator('#chessBoard .chess-foot');
  // whoever it is walks over first (up to the server's 3 minutes), then someone is to move
  await expect(foot).toHaveText(/Your move\.|to move…/, { timeout: 200_000 });
  const plies = () =>
    page.evaluate(() => (window as unknown as { __h: { chess(): { plies: number } } }).__h.chess().plies);
  // play two of your moves; after each, the server takes it and the NPC (thought out in this browser) answers
  for (let mine = 0; mine < 2; mine++) {
    await expect(foot).toHaveText(/Your move\./, { timeout: 60_000 });
    const before = await plies();
    const from = await page.evaluate(() => {
      const H = (window as unknown as { __h: H }).__h;
      for (const el of document.querySelectorAll<HTMLElement>('#chessBoard .sq')) {
        el.click();
        if (H.board().targets.length) return el.dataset.sq ?? null;
      }
      return null;
    });
    expect(from).not.toBeNull();
    const to = (await page.evaluate(() => (window as unknown as { __h: H }).__h.board().targets))[0];
    await page.locator(`#chessBoard .sq[data-sq="${to}"]`).click();
    await expect.poll(plies, { timeout: 60_000 }).toBe(before + 2); // yours, then theirs
  }
  await expect(foot).toHaveText(/Your move\./);
  await page.locator('#chessBoard .leave').click();
  await expect(page.locator('#chessBoard')).toBeHidden();
  // the server ended it: you left the board
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __h: { chess(): { reason: string | null } } }).__h.chess().reason), {
      timeout: 15_000,
    })
    .toBe('left');
  expect(errors).toEqual([]);
});

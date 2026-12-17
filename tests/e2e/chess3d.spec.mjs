// Astra's boards in the world behind ?chess (src/ui/chess/scene.ts): both boards load with all 32 pieces in the
// start position, the near pieces at full detail, and a1 is at White's near left (one reflection, not two).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const B = JSON.parse(readFileSync('content/world/chess-boards.json', 'utf8')).boards;
const SHOTS = process.env.CHESS_SHOTS; // a folder: also save the views for a person to look at

/** Stand at White's spot of a board, looking at its centre (forward is (−sin yaw, −cos yaw)). */
async function whiteView(page, step, draw, id, pitch) {
  const b = B[id];
  const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
  const [lx, lz] = b.stand.w;
  const x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c;
  await page.evaluate(({ x, z, yaw, pitch }) => __h.set(x, z, yaw, pitch), { x, z, yaw: Math.atan2(-(b.x - x), -(b.z - z)), pitch });
  await step(3);
  if (SHOTS) await draw(2);
}

test('both boards load, 32 pieces each in the start position, near pieces detailed', async ({ page }) => {
  test.setTimeout(240000);
  const { errors, step, draw } = await openGame(page, '&chess');
  if (SHOTS) await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
  await expect.poll(() => page.evaluate(() => __h.chess3d().loaded), { timeout: 120000 }).toBe(true);
  await whiteView(page, step, draw, 'heartwood', -0.35);
  const s = await page.evaluate(() => __h.chess3d());
  expect(s.failed).toBe(false);
  expect(s.boards.heartwood.pieces).toBe(32);
  expect(s.boards.heartwood.near).toBe(32);
  if (SHOTS) await page.locator('canvas').first().screenshot({ path: `${SHOTS}/heartwood-white.png` });
  await whiteView(page, step, draw, 'bone', -0.25);
  expect((await page.evaluate(() => __h.chess3d())).boards.bone.pieces).toBe(32);
  if (SHOTS) await page.locator('canvas').first().screenshot({ path: `${SHOTS}/bone-white.png` });
  expect(errors).toEqual([]);
});

/** Brightness (0–255) of the drawn canvas at screen points given in −1…1 (y up). */
async function brightness(page, pts) {
  const png = (await page.locator('canvas').first().screenshot()).toString('base64');
  return page.evaluate(
    async ({ png, pts }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      return pts.map(({ x, y }) => {
        const px = Math.round(((x + 1) / 2) * (c.width - 1)),
          py = Math.round(((1 - y) / 2) * (c.height - 1));
        const d = g.getImageData(px - 2, py - 2, 5, 5).data;
        let s = 0;
        for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
        return s / (d.length / 4);
      });
    },
    { png, pts },
  );
}

test('a1 is the dark square at White\'s near left (one reflection, not two)', async ({ page }) => {
  test.setTimeout(240000);
  const { errors, step, draw } = await openGame(page, '&chess');
  await page.addStyleTag({ content: 'body > :not(canvas) { visibility: hidden !important; }' });
  await expect.poll(() => page.evaluate(() => __h.chess3d().loaded), { timeout: 120000 }).toBe(true);
  await page.evaluate(() => __h.chessOnly(true)); // only the board: no grass blade or moth over a square
  await whiteView(page, step, draw, 'heartwood', -1.2);
  await draw(2);
  if (SHOTS) await page.locator('canvas').first().screenshot({ path: `${SHOTS}/heartwood-down.png` });
  const at = (sq) => page.evaluate((sq) => __h.chessSquare('heartwood', sq), sq);
  const [a1, h1, a8, a3, b3, a4] = await Promise.all(['a1', 'h1', 'a8', 'a3', 'b3', 'a4'].map(at));
  // geometry: from White's side the a-file is on the left, rank 1 nearest (lowest on screen)
  expect(a1.front && h1.front).toBe(true);
  expect(a1.x).toBeLessThan(h1.x);
  expect(a1.y).toBeLessThan(a8.y);
  // colour: the empty third rank alternates dark (a3, like a1) and light (b3); a4 is light too
  const [da3, lb3, la4] = await brightness(page, [a3, b3, a4]);
  expect(da3).toBeLessThan(lb3);
  expect(da3).toBeLessThan(la4);
  expect(errors).toEqual([]);
});

// --- D2: playing in 3D: the views, clicking squares, marks, a move travelling ---
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ME = { kind: 'player', id: 'p_me', name: 'Me', board: 'heartwood' };
const HANK = { kind: 'npc', id: 'hank', board: 'heartwood' };
const game = (over) => ({ id: 'g1', white: ME, black: HANK, fen: START, last: null, moves: [], status: 'playing', level: 'easy', turnSince: Date.now(), ...over });
const chessMsg = (page, m) => page.evaluate((m) => __h.net({ type: 'chess', v: 1, seq: 0, waiting: null, ...m }), m);

/** Click the canvas where a square shows. */
async function clickSq(page, sq) {
  const p = await page.evaluate((sq) => __h.chessSquare('heartwood', sq), sq);
  const box = await page.locator('canvas').first().boundingBox();
  await page.mouse.click(box.x + ((p.x + 1) / 2) * box.width, box.y + ((1 - p.y) / 2) * box.height);
}

test('in 3D: at the board, click e2 then e4 on the board itself; marks show; the move travels; above and flat views', async ({ page }) => {
  test.setTimeout(240000);
  const { errors, step } = await openGame(page, '&chess');
  await expect.poll(() => page.evaluate(() => __h.chess3d().loaded), { timeout: 120000 }).toBe(true);
  await page.evaluate(() => __h.fakeOnline());
  const H = B.heartwood;
  // White's side, a little behind the seat (the board's own +z, turned by rotY), facing the board
  const back = { x: H.x + 1.2 * Math.sin(H.rotY), z: H.z + 1.2 * Math.cos(H.rotY) };
  await page.evaluate(({ x, z, yaw }) => __h.set(x, z, yaw, 0), { ...back, yaw: H.rotY });
  await page.evaluate((H) =>
    __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [],
      npcs: [{ id: 'hank', name: 'Hank Walden', x: H.x - 3 * Math.sin(H.rotY), y: 0, z: H.z - 3 * Math.cos(H.rotY), rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] }] }),
  H);
  await chessMsg(page, { game: game({}) });
  await step(3);
  // the 3D view is the default once the boards are in: the panel shrinks; the view is from White's side
  expect((await page.evaluate(() => __h.board())).mode).toBe('world');
  await expect(page.locator('#chessBoard')).toHaveClass(/compact/);
  expect((await page.evaluate(() => __h.chess3d())).view).toBe(true);
  const [a1, h1, a8] = await Promise.all(['a1', 'h1', 'a8'].map((s) => page.evaluate((s) => __h.chessSquare('heartwood', s), s)));
  expect(a1.x).toBeLessThan(h1.x);
  expect(a1.y).toBeLessThan(a8.y);
  // click the pawn, then its square
  await clickSq(page, 'e2');
  await step(1);
  let b = await page.evaluate(() => __h.board());
  expect(b.picked).toBe('e2');
  expect(b.targets.sort()).toEqual(['e3', 'e4']);
  expect((await page.evaluate(() => __h.chess3d())).boards.heartwood.marks).toBe(3);
  await clickSq(page, 'e4');
  expect((await page.evaluate(() => __h.sent())).chess.at(-1)).toEqual({ op: 'move', uci: 'e2e4', ply: 0, game: 'g1' });
  // the server applies it: the pawn travels for half a second, then rests on e4
  await chessMsg(page, { game: game({ fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', last: 'e2e4', moves: ['e2e4'] }) });
  await step(2);
  expect((await page.evaluate(() => __h.chess3d())).moving).toBe(true);
  await step(40);
  expect((await page.evaluate(() => __h.chess3d())).moving).toBe(false);
  expect((await page.evaluate(() => __h.chess3d())).boards.heartwood.marks).toBe(2); // the last move, both squares
  // from above: a1 bottom left, h8 top right
  await page.locator('#chessBoard .chess-modes button[data-mode="above"]').click();
  await step(2);
  const [ta1, th8] = await Promise.all(['a1', 'h8'].map((s) => page.evaluate((s) => __h.chessSquare('heartwood', s), s)));
  expect(ta1.x).toBeLessThan(th8.x);
  expect(ta1.y).toBeLessThan(th8.y);
  // the flat board: the panel's grid again, and the world's own camera; remembered
  await page.locator('#chessBoard .chess-modes button[data-mode="flat"]').click();
  await step(2);
  await expect(page.locator('#chessBoard .chess-grid')).toBeVisible();
  expect((await page.evaluate(() => __h.chess3d())).view).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('lh_chess_view'))).toBe('flat');
  expect(errors).toEqual([]);
});

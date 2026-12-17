// Chess at the two linked boards (docs/design/chess.md), without a server: the server's `chess`, `chessWaiting` and
// `chess_refused` go through the real schema (__h.net); __h.sent().chess records what the game would send.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openGame } from './helpers.mjs';

const BOARDS = JSON.parse(readFileSync(new URL('../../content/world/chess-boards.json', import.meta.url), 'utf8'));
const H = BOARDS.boards.heartwood;
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ME = { kind: 'player', id: 'p_me', name: 'Me', board: 'heartwood' };
const HANK = { kind: 'npc', id: 'hank', board: 'heartwood' };
const npc = (id, name, x, z) => ({ id, name, x, y: 0, z, rotY: 0, routeOffsetMs: 0, pausedAt: 1, spots: [] });
const game = (over) => ({
  id: 'g1', white: ME, black: HANK, fen: START, last: null, moves: [],
  status: 'playing', level: 'easy', turnSince: Date.now(), ...over,
});
const feed = (page, m) => page.evaluate((m) => __h.net({ type: 'chess', v: 1, seq: 0, waiting: null, ...m }), m);
const sent = async (page) => (await page.evaluate(() => __h.sent())).chess;
const sq = (page, s) => page.locator(`#chessBoard .sq[data-sq="${s}"]`);

/** Online, standing at the Heartwood board, Hank nearby. */
async function atBoard(page, step) {
  // these tests play on the flat board (the 3D views have chess3d.spec)
  await page.evaluate(() => localStorage.setItem('lh_chess_view', 'flat'));
  await step(1);
  await page.evaluate(() => __h.fakeOnline());
  // White's side, a little behind the seat (the board's own +z, turned by rotY), facing the board
  await page.evaluate(({ x, z, rotY }) => __h.set(x + 1.2 * Math.sin(rotY), z + 1.2 * Math.cos(rotY), rotY, 0), H);
  await page.evaluate(
    (npcs) => __h.net({ type: 'welcome', v: 1, seq: 1, playerId: 'p_me', serverTime: Date.now(), tick: 0, resumed: false, players: [], npcs }),
    [npc('hank', 'Hank Walden', H.x - 3 * Math.sin(H.rotY), H.z - 3 * Math.cos(H.rotY))],
  );
  await step(60);
}

test('hidden until the boards are placed: without ?chess, nothing on A by a board', async ({ page }) => {
  const { errors, step } = await openGame(page);
  await atBoard(page, step);
  await page.keyboard.press('KeyA');
  expect(await page.locator('#actions button', { hasText: /chess|Watch the game/i }).count()).toBe(0);
  expect(errors).toEqual([]);
});

test('A by a board: Play chess → play Hank at a difficulty, or wait; far from it, nothing', async ({ page }) => {
  const { errors, step } = await openGame(page, '&chess');
  await atBoard(page, step);
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Play chess' }).click();
  await expect(page.locator('#chessChoice')).toBeVisible();
  await expect(page.locator('#chessChoice')).toContainText('Play Hank Walden:');
  await page.locator('#chessChoice button[data-level="medium"]').click();
  expect(await sent(page)).toEqual([{ op: 'sit', board: 'heartwood' }, { op: 'choose', vs: 'npc', level: 'medium' }]);
  // or wait for a player: everyone else hears it
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Play chess' }).click();
  await page.locator('#chessChoice .wait').click();
  expect((await sent(page)).slice(-2)).toEqual([{ op: 'sit', board: 'heartwood' }, { op: 'wait' }]);
  // far away: no chess on A
  await page.evaluate(({ x, z }) => __h.set(x + 20, z, 0, 0), H);
  await page.keyboard.press('KeyA');
  expect(await page.locator('#actions button', { hasText: /chess/i }).count()).toBe(0);
  expect(errors).toEqual([]);
});

test('your game against Hank: click to move; on his turn your browser thinks for him and sends it once', async ({ page }) => {
  const { errors, step } = await openGame(page, '&chess');
  await atBoard(page, step);
  await feed(page, { game: game({}), waiting: null });
  await expect(page.locator('#chessBoard')).toBeVisible();
  await expect(page.locator('#chessBoard .chess-foot')).toHaveText('Your move.');
  expect(await page.evaluate(() => __h.ui())).toBe('chess');
  await sq(page, 'e2').click();
  expect((await page.evaluate(() => __h.board())).targets.sort()).toEqual(['e3', 'e4']);
  await sq(page, 'e4').click();
  expect((await sent(page)).at(-1)).toEqual({ op: 'move', uci: 'e2e4', ply: 0, game: 'g1' });
  // the server applies it: Hank to move, and the game thinks for him
  const after = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  await feed(page, { game: game({ fen: after, last: 'e2e4', moves: ['e2e4'] }) });
  await expect(page.locator('#chessBoard .chess-foot')).toHaveText('Hank Walden to move…');
  await expect.poll(async () => (await sent(page)).filter((o) => o.op === 'npcMove').length, { timeout: 15_000 }).toBe(1);
  const nm = (await sent(page)).find((o) => o.op === 'npcMove');
  expect(nm.ply).toBe(1);
  expect(nm.game).toBe('g1');
  expect(nm.uci).toMatch(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
  // the same state again (a repeat): not sent twice
  await feed(page, { game: game({ fen: after, last: 'e2e4', moves: ['e2e4'] }) });
  await page.waitForTimeout(500);
  expect((await sent(page)).filter((o) => o.op === 'npcMove').length).toBe(1);
  // resign
  await page.locator('#chessBoard .resign').click();
  expect((await sent(page)).at(-1)).toEqual({ op: 'resign', game: 'g1' });
  await feed(page, { game: game({ fen: after, moves: ['e2e4'], status: 'won', result: 'black', reason: 'resign' }) });
  await expect(page.locator('#chessBoard .chess-foot')).toHaveText('Hank Walden wins: resigned.');
  await expect(page.locator('#chessBoard .resign')).toBeHidden();
  expect(errors).toEqual([]);
});

test('a promotion asks which piece', async ({ page }) => {
  const { errors, step } = await openGame(page, '&chess');
  await atBoard(page, step);
  await feed(page, { game: game({ fen: '8/4P2k/8/8/8/8/8/4K3 w - - 0 1', moves: ['e2e4', 'e7e5', 'g1f3'] }) });
  await sq(page, 'e7').click();
  await sq(page, 'e8').click();
  await expect(page.locator('#chessBoard .chess-promo')).toBeVisible();
  await page.locator('#chessBoard .chess-promo button[data-piece="n"]').click();
  expect((await sent(page)).at(-1)).toEqual({ op: 'move', uci: 'e7e8n', ply: 3, game: 'g1' });
  expect(errors).toEqual([]);
});

test("watching someone else's game: read-only, from either board; a waiting player is announced", async ({ page }) => {
  const { errors, step } = await openGame(page, '&chess');
  await atBoard(page, step);
  const wren = { kind: 'player', id: 'p_wren', name: 'Wren', board: 'heartwood' },
    moss = { kind: 'player', id: 'p_moss', name: 'Moss', board: 'bone' };
  await feed(page, { game: game({ white: wren, black: moss, level: undefined }) });
  await expect(page.locator('#chessBoard')).toBeHidden(); // not yours: nothing opens by itself
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Watch the game' }).click();
  await expect(page.locator('#chessBoard')).toBeVisible();
  await expect(page.locator('#chessBoard .chess-foot')).toHaveText('Wren to move…');
  await sq(page, 'e2').click();
  expect((await page.evaluate(() => __h.board())).picked).toBeNull(); // read-only
  await expect(page.locator('#chessBoard .resign')).toBeHidden();
  await page.locator('#chessBoard .leave').click();
  await expect(page.locator('#chessBoard')).toBeHidden();
  expect((await sent(page)).length).toBe(0); // watching sends nothing
  // the game ends; someone waits at the Bone Garden
  await feed(page, { game: null, waiting: { board: 'bone', name: 'Wren' } });
  await page.evaluate(() => __h.net({ type: 'chessWaiting', v: 1, seq: 0, board: 'bone', name: 'Wren' }));
  expect((await page.evaluate(() => __h.survival())).notes.join(' ')).toContain('Wren is waiting to play chess at the Bone Garden.');
  await page.keyboard.press('KeyA');
  await page.locator('#actions button', { hasText: 'Play Wren' }).click();
  expect((await sent(page)).at(-1)).toEqual({ op: 'sit', board: 'heartwood' });
  expect(errors).toEqual([]);
});

test('a player gone quiet for 5 minutes on their move can be claimed against; a refusal is one plain line', async ({ page }) => {
  const { errors, step } = await openGame(page, '&chess');
  await atBoard(page, step);
  const wren = { kind: 'player', id: 'p_wren', name: 'Wren', board: 'bone' };
  const after = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  await feed(page, { game: game({ black: wren, level: undefined, fen: after, moves: ['e2e4'], turnSince: Date.now() - 60_000 }) });
  await expect(page.locator('#chessBoard .claim')).toBeHidden();
  await feed(page, { game: game({ black: wren, level: undefined, fen: after, moves: ['e2e4'], turnSince: Date.now() - 6 * 60_000 }) });
  await expect(page.locator('#chessBoard .claim')).toBeVisible();
  await page.locator('#chessBoard .claim').click();
  expect((await sent(page)).at(-1)).toEqual({ op: 'claim', game: 'g1' });
  await page.evaluate(() => __h.net({ type: 'error', v: 1, seq: 0, code: 'chess_refused', replyTo: 'chess1', reason: 'too_early' }));
  expect((await page.evaluate(() => __h.survival())).notes.join(' ')).toContain('Give them a little longer.');
  expect(errors).toEqual([]);
});

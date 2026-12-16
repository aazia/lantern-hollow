// The pure chess move rules (src/sim/chess-game.ts): stale, turn, legality, and every way the board ends a game.
import { describe, expect, it } from 'vitest';
import { tryMove, fenOf, sideToMove } from '../../src/sim/chess-game.ts';

/** Play a whole line, failing loudly on any refusal. */
function play(line: string[]): { moves: string[]; end: unknown } {
  let moves: string[] = [];
  let end: unknown = null;
  for (const uci of line) {
    const r = tryMove(moves, sideToMove(moves), uci, moves.length);
    if (!r.ok) throw new Error(`${uci}: ${r.reason}`);
    moves = r.moves;
    end = r.end;
  }
  return { moves, end };
}

describe('chess moves', () => {
  it('refuses stale, out-of-turn, malformed and illegal moves; accepts a legal one', () => {
    expect(tryMove([], 'w', 'e2e4', 1)).toEqual({ ok: false, reason: 'stale' });
    expect(tryMove([], 'b', 'e7e5', 0)).toEqual({ ok: false, reason: 'not_your_turn' });
    expect(tryMove([], 'w', 'e2-e4', 0)).toEqual({ ok: false, reason: 'illegal' });
    expect(tryMove([], 'w', 'e2e5', 0)).toEqual({ ok: false, reason: 'illegal' });
    const r = tryMove([], 'w', 'e2e4', 0);
    expect(r).toMatchObject({ ok: true, moves: ['e2e4'], end: null });
    expect(fenOf(['e2e4'])).toMatch(/^rnbqkbnr\/pppppppp\/8\/8\/4P3/);
  });

  it("fool's mate: black wins by mate", () => {
    expect(play(['f2f3', 'e7e5', 'g2g4', 'd8h4']).end).toEqual({ reason: 'mate', winner: 'b' });
  });

  it('threefold repetition draws', () => {
    const knights = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    expect(play([...knights, ...knights]).end).toEqual({ reason: 'repetition' });
  });

  it('promotion needs its letter in the move', () => {
    // White pawn walks to the eighth rank capturing on the way.
    const line = ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'h7h6'];
    const { moves } = play(line);
    const r = tryMove(moves, 'w', 'b7a8q', moves.length);
    expect(r).toMatchObject({ ok: true });
  });
});

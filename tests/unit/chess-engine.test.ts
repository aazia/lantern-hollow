// Chess (docs/design/chess.md): the vendored rules (chess.js 1.4.0) and Azia's engine (src/core/chess/engine.ts).
// Strength is measured offline against Stockfish (tools/chess/calibrate.ts), not here; these pin the rules, that
// every level plays legal moves in time, and that no level from Medium up misses a mate in one.
import { describe, expect, it } from 'vitest';
import { Chess } from '../../src/core/chess/chess.js';
import { DIFFICULTY, MATE, botMove, evaluate, scoreMoves } from '../../src/core/chess/engine.ts';

const seq = (seed: number) => () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;

describe('rules (chess.js, as the server will check them)', () => {
  it('castling, en passant and promotion are legal; an illegal move throws', () => {
    const c = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(c.move('e1g1').san).toBe('O-O');
    const e = new Chess('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    expect(e.move('e5d6').isEnPassant()).toBe(true);
    const p = new Chess('8/4P3/8/8/8/8/8/k3K3 w - - 0 1');
    expect(p.move('e7e8q').san).toBe('e8=Q');
    expect(() => new Chess().move('e2e5')).toThrow();
  });
  it('mate, stalemate and the forced draws', () => {
    const m = new Chess();
    for (const u of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) m.move(u);
    expect(m.isCheckmate()).toBe(true);
    expect(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').isStalemate()).toBe(true);
    expect(new Chess('8/8/8/8/8/8/8/k1K5 w - - 0 1').isInsufficientMaterial()).toBe(true);
  });
});

describe("the bot (Azia's engine)", () => {
  it('the evaluation is from the side to move, and even at the start', () => {
    expect(Math.abs(evaluate(new Chess()))).toBeLessThan(30);
    const up = 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; // black has no queen
    expect(evaluate(new Chess(up))).toBeGreaterThan(800);
  });

  it('every level plays a legal move from a few positions, within its time', () => {
    const fens = [
      new Chess().fen(),
      'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
      '8/8/4k3/8/2K5/8/3P4/8 w - - 0 1',
    ];
    for (const level of ['easy', 'medium', 'hard'] as const)
      for (const fen of fens) {
        const t0 = performance.now();
        const uci = botMove(fen, DIFFICULTY[level], seq(7));
        const ms = performance.now() - t0;
        expect(uci).not.toBeNull();
        expect(() => new Chess(fen).move(uci as string)).not.toThrow();
        expect(ms).toBeLessThan(DIFFICULTY[level].timeMs + 3000); // the last iteration may finish a little late
      }
  }, 60_000);

  it('Medium and Hard never miss a mate in one; Hard finds a mate in two', () => {
    const m1 = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'; // Rd8#
    for (const level of ['medium', 'hard'] as const)
      for (let i = 0; i < 10; i++) expect(botMove(m1, DIFFICULTY[level], seq(i))).toBe('d1d8');
    const m2 = '6k1/5ppp/8/8/8/8/1r6/RR4K1 w - - 0 1'; // Ra8+ Rb8 Rxb8#
    const s = scoreMoves(m2, DIFFICULTY.hard.depth, DIFFICULTY.hard.timeMs, undefined, true);
    expect(s[0]?.score).toBeGreaterThan(MATE - 50);
  }, 60_000);

  it('Easy sometimes gives material away; Hard never adds noise', () => {
    expect(DIFFICULTY.easy.giftRate).toBeGreaterThan(0.1);
    expect(DIFFICULTY.hard.noise).toBe(0);
    expect(DIFFICULTY.hard.giftRate).toBe(0);
  });
});

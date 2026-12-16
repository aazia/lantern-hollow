// The chess bot (docs/design/chess.md): Azia's own engine from her chess-trainer (public/engine.js), ported to
// TypeScript with credit. A small alpha-beta search with quiescence and piece-square tables on top of chess.js
// internals (./chess.js, vendored 1.4.0). Added here for Hard: a transposition table, killer moves and a deeper
// time-boxed iterative deepening. Pure apart from the clock and the dice, which are passed in. Runs in a Web Worker
// in the game (src/ui/chess/worker.ts), never on the frame; the server never searches, it only checks moves.
import { Chess, type InternalMove } from './chess.js';

export const VAL = { p: 100, n: 310, b: 320, r: 500, q: 900, k: 0 } as const;
export const MATE = 100000;
type Pc = keyof typeof VAL;

// piece-square tables (white's view, a8..h8 first row), small values (Azia's)
const PST: Record<Pc, readonly number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25,
    10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0,
    0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20,
    0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5,
    5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0,
    0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5,
    5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10,
    -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50,
    -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20,
    -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

export const sqName = (s: number): string => ('abcdefgh'[s & 15] ?? '?') + (8 - (s >> 4));
export const uciOf = (m: InternalMove): string => sqName(m.from) + sqName(m.to) + (m.promotion ?? '');

/** The position from the side to move's point of view, in centipawns (Azia's evaluation). */
export function evaluate(c: Chess): number {
  const b = c._board;
  let score = 0,
    wMat = 0,
    bMat = 0,
    wk = -1,
    bk = -1;
  const early = c._moveNumber <= 10;
  for (let s = 0; s < 128; s++) {
    if (s & 0x88) {
      s += 7;
      continue;
    }
    const p = b[s];
    if (!p) continue;
    const t = p.type as Pc;
    if (p.color === 'w') {
      score += VAL[t] + (PST[t][(s >> 4) * 8 + (s & 7)] ?? 0);
      if (t !== 'k' && t !== 'p') wMat += VAL[t];
      if (t === 'k') wk = s;
      // discourage early queen sorties a little
      if (early && t === 'q' && s !== 0x73) score -= 15;
    } else {
      score -= VAL[t] + (PST[t][(7 - (s >> 4)) * 8 + (s & 7)] ?? 0);
      if (t !== 'k' && t !== 'p') bMat += VAL[t];
      if (t === 'k') bk = s;
      if (early && t === 'q' && s !== 0x03) score += 15;
    }
  }
  // lone-king endings: push the weak king to the edge, bring kings together
  if ((wMat === 0 || bMat === 0) && wMat !== bMat) {
    const weak = wMat === 0 ? wk : bk,
      strong = wMat === 0 ? bk : wk;
    const wf = weak & 7,
      wr = weak >> 4;
    const centerDist = Math.max(3 - wf, wf - 4) + Math.max(3 - wr, wr - 4);
    const kd = Math.abs((weak & 7) - (strong & 7)) + Math.abs((weak >> 4) - (strong >> 4));
    const bonus = centerDist * 20 + (14 - kd) * 6;
    score += wMat === 0 ? -bonus : bonus;
  }
  return c._turn === 'w' ? score : -score;
}

const same = (a: InternalMove, b: InternalMove | undefined): boolean =>
  !!b && a.from === b.from && a.to === b.to && a.promotion === b.promotion;

/** Captures first (most valuable victim, least valuable attacker), promotions, then the hash move and killers. */
function order(
  moves: InternalMove[],
  hashMove?: InternalMove,
  killers?: (InternalMove | undefined)[],
): InternalMove[] {
  const key = new Map<InternalMove, number>();
  for (const m of moves) {
    let o = (m.captured ? 10 * VAL[m.captured] - VAL[m.piece] / 10 + 1000 : 0) + (m.promotion ? 800 : 0);
    if (same(m, hashMove)) o += 100_000;
    else if (!m.captured && killers && (same(m, killers[0]) || same(m, killers[1]))) o += 500;
    key.set(m, o);
  }
  return moves.sort((a, b) => (key.get(b) ?? 0) - (key.get(a) ?? 0));
}

type Bound = 0 | 1 | 2; // exact, lower, upper
interface TTEntry {
  depth: number;
  score: number;
  bound: Bound;
  move?: InternalMove;
}

class Searcher {
  nodes = 0;
  stop = false;
  /** Transposition table (off for the weaker levels, which play as Azia's original). */
  readonly tt: Map<bigint, TTEntry> | null;
  readonly killers: (InternalMove | undefined)[][] = [];
  constructor(
    readonly c: Chess,
    readonly deadline: number,
    readonly now: () => number,
    strong: boolean,
  ) {
    this.tt = strong ? new Map() : null;
  }
  q(alpha: number, beta: number, ply: number): number {
    this.nodes++;
    const stand = evaluate(this.c);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 6 + (this.tt ? 4 : 0)) return stand;
    const caps = order(this.c._moves({ legal: true }).filter((m) => m.captured || m.promotion));
    for (const m of caps) {
      this.c._makeMove(m);
      const v = -this.q(-beta, -alpha, ply + 1);
      this.c._undoMove();
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  ab(depth: number, alpha: number, beta: number, ply: number): number {
    if ((++this.nodes & 1023) === 0 && this.now() > this.deadline) this.stop = true;
    if (this.stop) return 0;
    const moves = this.c._moves({ legal: true });
    if (!moves.length) return this.c.inCheck() ? -MATE + ply : 0;
    if (ply > 0 && this.c._halfMoves >= 100) return 0;
    if (depth <= 0) return this.q(alpha, beta, ply);
    const key = this.c._hash;
    const hit = this.tt?.get(key);
    if (hit && hit.depth >= depth && ply > 0) {
      if (hit.bound === 0) return hit.score;
      if (hit.bound === 1 && hit.score >= beta) return hit.score;
      if (hit.bound === 2 && hit.score <= alpha) return hit.score;
    }
    const a0 = alpha;
    let best = -Infinity;
    let bestMove: InternalMove | undefined;
    const killers = (this.killers[ply] ??= []);
    for (const m of order(moves, hit?.move, this.tt ? killers : undefined)) {
      this.c._makeMove(m);
      const v = -this.ab(depth - 1, -beta, -alpha, ply + 1);
      this.c._undoMove();
      if (this.stop) return 0;
      if (v > best) {
        best = v;
        bestMove = m;
      }
      if (v > alpha) alpha = v;
      if (alpha >= beta) {
        if (!m.captured && !same(m, killers[0])) {
          killers[1] = killers[0];
          killers[0] = m;
        }
        break;
      }
    }
    if (this.tt && this.tt.size < 400_000)
      this.tt.set(key, {
        depth,
        score: best,
        bound: best <= a0 ? 2 : best >= beta ? 1 : 0,
        ...(bestMove && { move: bestMove }),
      });
    return best;
  }
}

export interface Scored {
  uci: string;
  m: InternalMove;
  score: number;
}

/**
 * Scores every root move (side to move's POV), best first; exact scores for all moves (no root pruning).
 * Iterative deepening: if time runs out mid-iteration, the last complete depth is used. `strong` turns on the
 * transposition table, killer moves and deeper quiescence (Hard).
 */
export function scoreMoves(
  fen: string,
  depth = 2,
  timeMs = 1500,
  now: () => number = () => performance.now(),
  strong = false,
): Scored[] {
  const c = new Chess(fen);
  const s = new Searcher(c, now() + timeMs, now, strong);
  let done: Scored[] | null = null;
  let root = order(c._moves({ legal: true }));
  for (let d = 1; d <= depth; d++) {
    const out: Scored[] = [];
    for (const m of root) {
      c._makeMove(m);
      const v = -s.ab(d - 1, -Infinity, Infinity, 1);
      c._undoMove();
      if (s.stop) break;
      out.push({ uci: uciOf(m), m, score: v });
    }
    if (s.stop && done) break;
    if (s.stop) for (const m of root.slice(out.length)) out.push({ uci: uciOf(m), m, score: -MATE });
    out.sort((a, b) => b.score - a.score);
    done = out;
    root = out.map((x) => x.m); // the next depth looks at the best first
    if (s.stop) break;
    if (out[0] && out[0].score > MATE - 50) break; // a forced mate found: no need to look deeper
  }
  return done ?? [];
}

/** The three choices at the board (Azia): roughly Easy 100–300, Medium 800–1100, Hard 1700+ (calibrated offline). */
export type Difficulty = 'easy' | 'medium' | 'hard';
export interface BotConfig {
  depth: number;
  timeMs: number;
  /** Centipawns of randomness added to each move's score. */
  noise: number;
  /** How often it hands you material on purpose. */
  giftRate: number;
  strong: boolean;
}
/** Azia's level 1..10 (her chess-trainer), unchanged. */
export function botConfig(level: number): BotConfig {
  return {
    depth: level <= 3 ? 1 : level <= 7 ? 2 : 3,
    noise: Math.max(10, 140 - level * 13),
    giftRate: Math.max(0.03, 0.22 - level * 0.02),
    timeMs: 2500,
    strong: false,
  };
}
/** The game's three choices. Easy and Medium are Azia's levels; Hard searches deeper with the stronger search. */
export const DIFFICULTY: Record<Difficulty, BotConfig> = {
  easy: botConfig(1),
  medium: botConfig(6),
  hard: { depth: 8, timeMs: 2000, noise: 0, giftRate: 0, strong: true },
};

/** The bot's move (UCI) for this position, or null when the game is over. `rnd` and `now` are passed in. */
export function botMove(
  fen: string,
  cfg: BotConfig,
  rnd: () => number = Math.random,
  now: () => number = () => performance.now(),
): string | null {
  const scored = scoreMoves(fen, cfg.depth, cfg.timeMs, now, cfg.strong);
  const top = scored[0];
  if (!top) return null;
  const best = top.score;
  // forced mates are never thrown away above the weakest levels
  if (best > MATE - 50 && cfg.noise <= 90) return top.uci;
  if (rnd() < cfg.giftRate && best < MATE - 50) {
    // a move that loses roughly a minor piece or more, but not into mate
    const gifts = scored.filter(
      (x) => best - x.score >= 250 && best - x.score <= 700 && x.score > -MATE + 50,
    );
    const gift = gifts[Math.floor(rnd() * gifts.length)];
    if (gift) return gift.uci;
  }
  let pick = top,
    hi = -Infinity;
  for (const x of scored) {
    const v = x.score + (rnd() - 0.5) * 2 * cfg.noise;
    if (v > hi) {
      hi = v;
      pick = x;
    }
  }
  return pick.uci;
}

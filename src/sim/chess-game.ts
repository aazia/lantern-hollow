// The rules of one chess move, for the server's shared game (docs/design/chess.md). Pure: the game is its move list;
// each check replays it with the same chess.js the client vendors (src/core/chess), so repetition and the fifty-move
// count are exact and nothing but the list needs storing.
import { Chess } from '../core/chess/chess.js';
import type { Side } from './chess-boards.ts';

export type EndReason =
  | 'mate'
  | 'stalemate'
  | 'repetition'
  | 'fifty'
  | 'material'
  | 'resign'
  | 'left'
  | 'timeout'
  | 'gone'
  | 'npc_left';

/** How a game ended by the board itself (null: it goes on). `winner` only for mate. */
export type BoardEnd =
  { reason: 'mate'; winner: Side } | { reason: 'stalemate' | 'repetition' | 'fifty' | 'material' };

/** UCI: from, to, and an optional promotion letter (e2e4, e7e8q). */
export const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export type MoveRefusal = 'illegal' | 'stale' | 'not_your_turn';

/** The position after these moves. Throws only if the stored list itself is broken (never from a player's input). */
function replay(moves: readonly string[]): Chess {
  const c = new Chess();
  for (const m of moves) c.move(toMove(m));
  return c;
}

function toMove(uci: string): { from: string; to: string; promotion?: string } {
  const promotion = uci[4];
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), ...(promotion ? { promotion } : {}) };
}

/** Whose turn it is after these moves. */
export function sideToMove(moves: readonly string[]): Side {
  return moves.length % 2 === 0 ? 'w' : 'b';
}

/**
 * Try a move for `side`. `ply` is how many moves the sender saw (a stale or doubled move is refused, never applied
 * to the wrong position). On success: the new list, the position (FEN) and how the board ended it, if it did.
 */
export function tryMove(
  moves: readonly string[],
  side: Side,
  uci: string,
  ply: number,
): { ok: false; reason: MoveRefusal } | { ok: true; moves: string[]; fen: string; end: BoardEnd | null } {
  if (ply !== moves.length) return { ok: false, reason: 'stale' };
  if (sideToMove(moves) !== side) return { ok: false, reason: 'not_your_turn' };
  if (!UCI.test(uci)) return { ok: false, reason: 'illegal' };
  const c = replay(moves);
  try {
    c.move(toMove(uci));
  } catch {
    return { ok: false, reason: 'illegal' };
  }
  return { ok: true, moves: [...moves, uci], fen: c.fen(), end: boardEnd(c, side) };
}

function boardEnd(c: Chess, mover: Side): BoardEnd | null {
  if (c.isCheckmate()) return { reason: 'mate', winner: mover };
  if (c.isStalemate()) return { reason: 'stalemate' };
  if (c.isInsufficientMaterial()) return { reason: 'material' };
  if (c.isThreefoldRepetition()) return { reason: 'repetition' };
  if (c.isDrawByFiftyMoves()) return { reason: 'fifty' };
  return null;
}

/** The FEN after these moves. */
export function fenOf(moves: readonly string[]): string {
  return replay(moves).fen();
}

export const other = (s: Side): Side => (s === 'w' ? 'b' : 'w');

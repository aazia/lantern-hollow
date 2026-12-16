// Types for the vendored chess.js 1.4.0 (./chess.js, BSD-2-Clause, © 2025 Jeff Hlywa; the licence is in that file),
// only the parts the game, the server and Azia's engine (./engine.ts) use. The engine reaches into the internals
// (`_board`, `_moves`, `_makeMove`, …) for speed, as her chess-trainer does, so the vendored version is pinned.
export type Color = 'w' | 'b';
export type PieceSymbol = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Square = string;

export interface Piece {
  type: PieceSymbol;
  color: Color;
}

/** A verbose move (the public API). */
export interface Move {
  color: Color;
  from: Square;
  to: Square;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  san: string;
  lan: string;
  before: string;
  after: string;
  isCapture(): boolean;
  isPromotion(): boolean;
  isEnPassant(): boolean;
  isKingsideCastle(): boolean;
  isQueensideCastle(): boolean;
}

/** An internal move (0x88 squares), as `_moves` returns. */
export interface InternalMove {
  color: Color;
  from: number;
  to: number;
  piece: PieceSymbol;
  captured?: PieceSymbol;
  promotion?: PieceSymbol;
  flags: number;
}

export class Chess {
  constructor(fen?: string, opts?: { skipValidation?: boolean });
  load(fen: string, opts?: { skipValidation?: boolean; preserveHeaders?: boolean }): void;
  fen(): string;
  turn(): Color;
  get(square: Square): Piece | undefined;
  board(): ({ square: Square; type: PieceSymbol; color: Color } | null)[][];
  moves(opts: { verbose: true; square?: Square }): Move[];
  moves(opts?: { verbose?: false; square?: Square }): string[];
  /** Throws on an illegal move. */
  move(move: string | { from: Square; to: Square; promotion?: string }, opts?: { strict?: boolean }): Move;
  undo(): Move | null;
  history(): string[];
  history(opts: { verbose: true }): Move[];
  inCheck(): boolean;
  isCheck(): boolean;
  isCheckmate(): boolean;
  isStalemate(): boolean;
  isDraw(): boolean;
  isInsufficientMaterial(): boolean;
  isThreefoldRepetition(): boolean;
  isDrawByFiftyMoves(): boolean;
  isGameOver(): boolean;

  // internals the engine uses (pinned to 1.4.0)
  _board: (Piece | undefined)[];
  _turn: Color;
  _halfMoves: number;
  _moveNumber: number;
  _hash: bigint;
  _moves(opts?: { legal?: boolean }): InternalMove[];
  _makeMove(m: InternalMove): void;
  _undoMove(): InternalMove | null;
}

export function validateFen(fen: string): { ok: boolean; error?: string };

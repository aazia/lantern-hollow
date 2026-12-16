// Chess on the two linked boards (docs/design/chess.md): what the client sends and what the server answers. The
// server holds the one shared game (server/core/chess.ts); the client draws it on both boards and computes an NPC's
// move in the seated player's browser, which the server checks like any other move.
import { z } from 'zod';

export const CHESS_BOARD_IDS = ['heartwood', 'bone'] as const;
const Board = z.enum(CHESS_BOARD_IDS);
export const CHESS_LEVELS = ['easy', 'medium', 'hard'] as const;
const Level = z.enum(CHESS_LEVELS);
const Uci = z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/);
const Ply = z.number().int().min(0).max(2000);
/** The game an op is for (`ChessGame.id`): a move resent after a reconnect never lands in a newer game. Optional for
 *  older clients; when given and not the game now playing, the op is refused 'stale'. */
const GameId = z.string().max(40).optional();

/** What a player does at a board. `ply`: how many moves they saw (a stale move is refused, never misapplied). */
export const ChessOp = z.discriminatedUnion('op', [
  /** Sit at a board (within sitReach). Matching: someone waiting → play them; else seated, choosing. During a game:
   *  nothing to do (anyone near watches). */
  z.object({ op: z.literal('sit'), board: Board }),
  /** Seated and choosing: play an NPC (one near the board, else the nearest free one walks over). */
  z.object({ op: z.literal('choose'), vs: z.literal('npc'), level: Level }),
  /** Seated and choosing: wait for a player (everyone online hears it once). */
  z.object({ op: z.literal('wait') }),
  z.object({ op: z.literal('stopWaiting') }),
  z.object({ op: z.literal('move'), uci: Uci, ply: Ply, game: GameId }),
  /** The NPC's move, computed in the seated player's browser: only from them, only on the NPC's turn. */
  z.object({ op: z.literal('npcMove'), uci: Uci, ply: Ply, game: GameId }),
  /** The opponent has sat on their turn past the limit: end it ("timeout"). The server checks the time. */
  z.object({ op: z.literal('claim'), game: GameId }),
  z.object({ op: z.literal('resign'), game: GameId }),
  /** Leave the board: mid-game it ends it ('left'); waiting or choosing it frees the seat. */
  z.object({ op: z.literal('stand') }),
]);
export type ChessOp = z.infer<typeof ChessOp>;

export const ChessWho = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('player'), id: z.string(), name: z.string() }),
  z.object({ kind: z.literal('npc'), id: z.string() }),
]);
export type ChessWho = z.infer<typeof ChessWho>;
const Seat = z.intersection(ChessWho, z.object({ board: Board }));

export const CHESS_REASONS = [
  'mate',
  'stalemate',
  'repetition',
  'fifty',
  'material',
  'resign',
  'left',
  'timeout',
  'gone',
  'npc_left',
] as const;

export const ChessGame = z.object({
  id: z.string(),
  /** Each side and the board they sit at (both may share one). */
  white: Seat,
  black: Seat,
  fen: z.string(),
  last: Uci.nullable(),
  moves: z.array(Uci),
  status: z.enum(['playing', 'won', 'drawn', 'abandoned']),
  result: z.enum(['white', 'black', 'draw']).optional(),
  reason: z.enum(CHESS_REASONS).optional(),
  level: Level.optional(),
  /** The NPC walking over to play (chess.md matching 3): "Hank is coming over…". */
  comingNpc: z.string().optional(),
  /** When the side to move got the turn (server ms): `claim` works this long after it (CHESS.claimMs). */
  turnSince: z.number(),
});
export type ChessGame = z.infer<typeof ChessGame>;

export const ChessFailure = [
  'busy',
  'too_far',
  'not_your_turn',
  'illegal',
  'not_seated',
  'stale',
  'no_game',
  'not_waiting',
  'too_early',
] as const;
export type ChessFailure = (typeof ChessFailure)[number];

// Where the two chess boards are, and their seats (docs/design/chess.md): content/world/chess-boards.json, parsed with
// one schema by the game and the server (src/sim: pure, shared). Placeholder spots until visuals places them.
import { z } from 'zod';
import FILE from '../../content/world/chess-boards.json' with { type: 'json' };

export const BOARD_IDS = ['heartwood', 'bone'] as const;
export type BoardId = (typeof BOARD_IDS)[number];
export type Side = 'w' | 'b';

const finite = z.number().finite();
const Board = z.strictObject({ name: z.string().min(1).max(60), x: finite, z: finite, rotY: finite });
export const ChessBoards = z.strictObject({
  $comment: z.string().optional(),
  sitReach: finite.positive(),
  npcNear: finite.positive(),
  seatOffset: finite.positive(),
  boards: z.strictObject({ heartwood: Board, bone: Board }),
});
export type ChessBoards = z.infer<typeof ChessBoards>;

export const CHESS_BOARDS: ChessBoards = ChessBoards.parse(FILE);

/**
 * A seat at a board: the board's +z points from the light (white) seat to the dark one (Astra's chess brief: rank 8
 * toward +z), so white sits along −z and black along +z, `seatOffset` from the centre. `rotY` is
 * the body's facing (three's rotation.y, the model facing +z, as NPC routines use): toward the board's centre.
 */
export function seatPose(
  board: BoardId,
  side: Side,
  b: ChessBoards = CHESS_BOARDS,
): { x: number; z: number; rotY: number } {
  const c = b.boards[board];
  const d = side === 'w' ? -b.seatOffset : b.seatOffset;
  const x = c.x + Math.sin(c.rotY) * d,
    zz = c.z + Math.cos(c.rotY) * d;
  return { x, z: zz, rotY: Math.atan2(c.x - x, c.z - zz) };
}

/** The board within `sitReach` of (x, z) (of its centre), if any: the nearer one. */
export function boardAt(x: number, zz: number, b: ChessBoards = CHESS_BOARDS): BoardId | null {
  let best: BoardId | null = null;
  let bd = b.sitReach;
  for (const id of BOARD_IDS) {
    const d = Math.hypot(b.boards[id].x - x, b.boards[id].z - zz);
    if (d <= bd) {
      bd = d;
      best = id;
    }
  }
  return best;
}

// Where the two chess boards are, where each side sits or stands, and what you walk round there
// (docs/design/chess.md): content/world/chess-boards.json, parsed with one schema by the game and the server
// (src/sim: pure, shared). Each stands at the centre of its cleared site (content/world/clearings.json).
//
// Each board's own frame is Astra's art after one Z reflection (her z negated; she does the same in her preview),
// which gives the board the right handedness: files run along +x from a1 and ranks along −z, so white's end is +z
// and, looking down the board from there, a1 is front-left and dark. Everything here is in that frame, turned by rotY
// (three's rotation.y) and moved to (x, z).
import { z } from 'zod';
import FILE from '../../content/world/chess-boards.json' with { type: 'json' };
import type { Collider } from '../core/collide.ts';

export const BOARD_IDS = ['heartwood', 'bone'] as const;
export type BoardId = (typeof BOARD_IDS)[number];
export type Side = 'w' | 'b';

const finite = z.number().finite();
const pos = z.number().finite().positive();
const XZ = z.tuple([finite, finite]);
const Board = z.strictObject({
  name: z.string().min(1).max(60),
  x: finite,
  z: finite,
  rotY: finite,
  kind: z.enum(['table', 'ground']),
  square: pos,
  surfaceY: z.number().finite().min(0),
  a1: XZ,
  stand: z.strictObject({ w: XZ, b: XZ }),
  reach: pos,
  court: pos.optional(),
  solids: z.array(z.tuple([finite, finite, pos])).max(32),
});
export type Board = z.infer<typeof Board>;
export const ChessBoards = z.strictObject({
  $comment: z.string().optional(),
  npcNear: pos,
  boards: z.strictObject({ heartwood: Board, bone: Board }),
});
export type ChessBoards = z.infer<typeof ChessBoards>;

export const CHESS_BOARDS: ChessBoards = ChessBoards.parse(FILE);

/** A point in a board's own frame, in the world. */
export function toWorld(c: Board, lx: number, lz: number): { x: number; z: number } {
  const s = Math.sin(c.rotY),
    k = Math.cos(c.rotY);
  return { x: c.x + lx * k + lz * s, z: c.z - lx * s + lz * k };
}

/**
 * Where a side sits (a table) or stands (a ground board) to play: the world point and the body's facing
 * (three's rotation.y, the model facing +z, as NPC routines use), toward the board's centre.
 */
export function standPose(
  board: BoardId,
  side: Side,
  b: ChessBoards = CHESS_BOARDS,
): { x: number; z: number; rotY: number } {
  const c = b.boards[board];
  const [lx, lz] = c.stand[side];
  const p = toWorld(c, lx, lz);
  return { ...p, rotY: Math.atan2(c.x - p.x, c.z - p.z) };
}
/** @deprecated the old name, kept until the server moves to standPose. */
export const seatPose = standPose;

/** The board one of whose stand spots is within its `reach` of (x, z), if any: the nearer one. */
export function boardAt(x: number, zz: number, b: ChessBoards = CHESS_BOARDS): BoardId | null {
  let best: BoardId | null = null;
  let bd = Infinity;
  for (const id of BOARD_IDS)
    for (const side of ['w', 'b'] as const) {
      const p = standPose(id, side, b);
      const d = Math.hypot(p.x - x, p.z - zz);
      if (d <= b.boards[id].reach && d < bd) {
        bd = d;
        best = id;
      }
    }
  return best;
}

/** A square's centre ('e4') in the world, at the playing surface (y above the board's ground). */
export function squareAt(
  board: BoardId,
  sq: string,
  b: ChessBoards = CHESS_BOARDS,
): { x: number; y: number; z: number } {
  const c = b.boards[board];
  const f = sq.charCodeAt(0) - 97,
    r = Number(sq[1]) - 1;
  if (!(f >= 0 && f < 8 && r >= 0 && r < 8 && sq.length === 2)) throw new Error(`not a square: ${sq}`);
  const p = toWorld(c, c.a1[0] + f * c.square, c.a1[1] - r * c.square);
  return { ...p, y: c.surfaceY };
}

/** What everyone walks round at the boards (the Heartwood's stump, the Bone Garden's ten ribs). */
export function boardColliders(b: ChessBoards = CHESS_BOARDS): Collider[] {
  return BOARD_IDS.flatMap((id) => {
    const c = b.boards[id];
    return c.solids.map(([lx, lz, r]) => ({ kind: 'circle' as const, ...toWorld(c, lx, lz), r }));
  });
}

/** The ground boards' courts, as boxes NPC routes go round (players walk in among the pieces). */
export function courtNoGo(b: ChessBoards = CHESS_BOARDS): Collider[] {
  return BOARD_IDS.flatMap((id) => {
    const c = b.boards[id];
    return c.court === undefined
      ? []
      : [{ kind: 'box' as const, x: c.x, z: c.z, hw: c.court, hd: c.court, rotY: c.rotY }];
  });
}

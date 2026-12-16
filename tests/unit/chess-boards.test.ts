// The chess boards' data (src/sim/chess-boards.ts): parsed once for game and server; seats face the board.
import { describe, expect, it } from 'vitest';
import { BOARD_IDS, CHESS_BOARDS, boardAt, seatPose } from '../../src/sim/chess-boards.ts';
import { isWater } from '../../src/core/terrain.ts';

describe('chess boards', () => {
  it('both boards are on dry land, as are their seats', () => {
    for (const id of BOARD_IDS) {
      const b = CHESS_BOARDS.boards[id];
      expect(isWater(b.x, b.z), id).toBe(false);
      for (const s of ['w', 'b'] as const) {
        const p = seatPose(id, s);
        expect(isWater(p.x, p.z), `${id} ${s}`).toBe(false);
      }
    }
  });

  it('the two seats sit opposite each other, seatOffset away, each facing the centre', () => {
    const b = {
      ...CHESS_BOARDS,
      boards: { ...CHESS_BOARDS.boards, heartwood: { name: 'h', x: 10, z: 20, rotY: Math.PI / 2 } },
    };
    const w = seatPose('heartwood', 'w', b),
      k = seatPose('heartwood', 'b', b);
    expect(Math.hypot(w.x - 10, w.z - 20)).toBeCloseTo(b.seatOffset, 9);
    // rotY = 90°: the board's +z (toward black, rank 8) is the world's +x
    expect(w.x).toBeCloseTo(10 - b.seatOffset, 9);
    expect(k.x).toBeCloseTo(10 + b.seatOffset, 9);
    for (const p of [w, k]) {
      // facing (sin rotY, cos rotY) points at the centre
      const fx = Math.sin(p.rotY),
        fz = Math.cos(p.rotY);
      const tx = (10 - p.x) / b.seatOffset,
        tz = (20 - p.z) / b.seatOffset;
      expect(fx).toBeCloseTo(tx, 9);
      expect(fz).toBeCloseTo(tz, 9);
    }
  });

  it('boardAt: within sitReach of a board, the nearer; else none', () => {
    const h = CHESS_BOARDS.boards.heartwood;
    expect(boardAt(h.x + 1, h.z)).toBe('heartwood');
    expect(boardAt(h.x + CHESS_BOARDS.sitReach + 0.5, h.z)).toBeNull();
  });
});

// The chess boards' data (src/sim/chess-boards.ts): parsed once for game and server, equal to Astra's delivery after
// the one Z reflection; a1 is white's front-left; stand spots face the board; what everyone and NPCs walk round.
import { describe, expect, it } from 'vitest';
import {
  BOARD_IDS,
  CHESS_BOARDS,
  boardAt,
  boardColliders,
  courtNoGo,
  squareAt,
  standPose,
  type ChessBoards,
} from '../../src/sim/chess-boards.ts';
import { SITES, isWater } from '../../src/core/terrain.ts';
import { siteDistance } from '../../src/core/clearings.ts';
import MANIFEST from '../../assets/src/astra/chess/manifest.json' with { type: 'json' };

const astra = (id: string) => {
  const r = MANIFEST.rows.find((x) => x.id === id && x.lod === 0) as unknown as {
    square_m: number;
    playing_y_m: number;
    sockets: Record<string, number[]>;
  };
  return { ...r, s: (k: string) => r.sockets[k] ?? [] };
};
const turned = (rotY: number): ChessBoards => ({
  ...CHESS_BOARDS,
  boards: {
    heartwood: { ...CHESS_BOARDS.boards.heartwood, x: 10, z: 20, rotY },
    bone: { ...CHESS_BOARDS.boards.bone, x: -30, z: 5, rotY },
  },
});

describe('chess boards', () => {
  it("equal Astra's delivery with her z negated (the one reflection)", () => {
    const hw = CHESS_BOARDS.boards.heartwood,
      a = astra('chess-heartwood');
    expect([hw.square, hw.surfaceY]).toEqual([a.square_m, a.playing_y_m]);
    expect(hw.a1).toEqual([a.s('square_a1')[0], -(a.s('square_a1')[2] ?? 0)]);
    expect(hw.stand.w).toEqual([a.s('seat_white')[0], -(a.s('seat_white')[2] ?? 0)]);
    expect(hw.stand.b).toEqual([a.s('seat_black')[0], -(a.s('seat_black')[2] ?? 0)]);
    expect(hw.solids).toEqual([[0, 0, a.s('stem')[3]]]);
    const bg = CHESS_BOARDS.boards.bone,
      g = astra('chess-bonegarden');
    expect([bg.square, bg.surfaceY, bg.court]).toEqual([g.square_m, g.playing_y_m, 4 * g.square_m]);
    expect(bg.a1).toEqual([g.s('square_a1')[0], -(g.s('square_a1')[2] ?? 0)]);
    expect(bg.solids).toEqual(
      Array.from({ length: 10 }, (_, i) => {
        const [x = 0, , z = 0, r = 0] = g.s(`rib_0${i}`);
        return [x, -z, r];
      }),
    );
  });

  for (const rotY of [0, Math.PI / 2, 2.3])
    it(`a1 is front-left of white's stand spot and h8 the far right (rotY ${rotY.toFixed(2)})`, () => {
      const b = turned(rotY);
      for (const id of BOARD_IDS) {
        const me = standPose(id, 'w', b);
        // white looks along its facing; right-hand = facing × up = (−fz, 0, fx) for three's +y up
        const fx = Math.sin(me.rotY),
          fz = Math.cos(me.rotY);
        const rel = (sq: string) => {
          const p = squareAt(id, sq, b);
          return {
            fwd: (p.x - me.x) * fx + (p.z - me.z) * fz,
            right: (p.x - me.x) * -fz + (p.z - me.z) * fx,
          };
        };
        const a1 = rel('a1'),
          h1 = rel('h1'),
          a8 = rel('a8'),
          h8 = rel('h8');
        expect(a1.right, id).toBeLessThan(0);
        expect(h1.right, id).toBeGreaterThan(0);
        expect(a8.fwd, id).toBeGreaterThan(a1.fwd);
        expect(h8.right, id).toBeGreaterThan(0);
        expect(h8.fwd, id).toBeGreaterThan(h1.fwd);
        // black, across the board, sees it the other way round
        const them = standPose(id, 'b', b);
        expect(Math.hypot(them.x - b.boards[id].x, them.z - b.boards[id].z)).toBeCloseTo(
          Math.hypot(me.x - b.boards[id].x, me.z - b.boards[id].z),
          9,
        );
        expect(Math.abs(rel('h8').fwd - rel('a1').fwd)).toBeCloseTo(7 * b.boards[id].square, 9);
      }
    });

  it("each board stands at the centre of its cleared site (visuals' clearings.json), its squares and stand spots inside", () => {
    const site = { heartwood: 'heartwood', bone: 'bone-garden' } as const;
    for (const id of BOARD_IDS) {
      const c = CHESS_BOARDS.boards[id];
      const s = SITES.find((x) => x.id === site[id]);
      expect(s, id).toBeDefined();
      if (!s) continue;
      expect([c.x, c.z]).toEqual([s.x, s.z]);
      for (const sq of ['a1', 'h1', 'a8', 'h8']) {
        const p = squareAt(id, sq);
        expect(siteDistance(s, p.x, p.z), `${id} ${sq}`).toBeLessThan(0);
      }
      for (const side of ['w', 'b'] as const) {
        const p = standPose(id, side);
        expect(siteDistance(s, p.x, p.z), `${id} ${side}`).toBeLessThan(0);
      }
      for (const k of boardColliders())
        if (k.kind === 'circle' && Math.hypot(k.x - c.x, k.z - c.z) < 20)
          expect(siteDistance(s, k.x, k.z) + k.r, `${id} solid`).toBeLessThanOrEqual(0.01);
    }
  });

  it('stand spots face the centre; the Bone Garden ones are outside the court', () => {
    const b = turned(0.7);
    for (const id of BOARD_IDS)
      for (const s of ['w', 'b'] as const) {
        const p = standPose(id, s, b),
          c = b.boards[id];
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        expect(Math.sin(p.rotY)).toBeCloseTo((c.x - p.x) / d, 9);
        expect(Math.cos(p.rotY)).toBeCloseTo((c.z - p.z) / d, 9);
        if (c.court !== undefined) expect(d).toBeGreaterThan(c.court + 0.3);
      }
  });

  it('both boards, their stand spots and every square are on dry land', () => {
    for (const id of BOARD_IDS) {
      const b = CHESS_BOARDS.boards[id];
      expect(isWater(b.x, b.z), id).toBe(false);
      for (const s of ['w', 'b'] as const) {
        const p = standPose(id, s);
        expect(isWater(p.x, p.z), `${id} ${s}`).toBe(false);
      }
      for (const sq of ['a1', 'h1', 'a8', 'h8']) {
        const p = squareAt(id, sq);
        expect(isWater(p.x, p.z), `${id} ${sq}`).toBe(false);
      }
    }
  });

  it('boardAt: within reach of a stand spot, the nearer board; walking the court is not playing', () => {
    for (const id of BOARD_IDS) {
      const p = standPose(id, 'w'),
        c = CHESS_BOARDS.boards[id];
      expect(boardAt(p.x + 0.5, p.z)).toBe(id);
      expect(boardAt(p.x + c.reach + 0.5, p.z + c.reach + 0.5)).toBeNull();
    }
    const bone = CHESS_BOARDS.boards.bone;
    expect(boardAt(bone.x, bone.z)).toBeNull();
    expect(() => squareAt('bone', 'i9')).toThrow();
  });

  it('colliders: the stump and ten ribs for everyone, the court for NPC routes only', () => {
    const b = turned(Math.PI / 2);
    const solid = boardColliders(b);
    expect(solid.length).toBe(11);
    // turned 90°: a point at the board's local +x lands at world −z
    expect(solid[0]).toMatchObject({ kind: 'circle', x: 10, z: 20, r: 0.27 });
    const rib = solid[1] as { x: number; z: number };
    const [lx = 0, lz = 0] = b.boards.bone.solids[0] ?? [];
    expect(rib.x).toBeCloseTo(-30 + lz, 9);
    expect(rib.z).toBeCloseTo(5 - lx, 9);
    expect(courtNoGo(b)).toEqual([{ kind: 'box', x: -30, z: 5, hw: 7.2, hd: 7.2, rotY: Math.PI / 2 }]);
  });
});

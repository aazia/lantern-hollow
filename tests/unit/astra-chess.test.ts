// Astra's chess boards and pieces (assets/models/chess, made by Azia with Astra; manifest in
// assets/src/astra/chess): every file her manifest lists is there and nothing else, byte for byte (sha256), each with
// one mesh, one embedded PNG, the attributes the game draws with and no extensions; the boards carry the empties the
// game reads (square_a1, seats or ribs), at the places the manifest says; the numbers match docs/design/chess.md.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import MANIFEST from '../../assets/src/astra/chess/manifest.json' with { type: 'json' };

interface Gltf {
  nodes: { name: string; mesh?: number; translation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number> }[] }[];
  images?: { mimeType?: string }[];
  extensionsUsed?: string[];
}
const DIR = 'assets/models/chess';
const json = (file: string): Gltf => {
  const b = fs.readFileSync(file);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Gltf;
};
type Row = (typeof MANIFEST.rows)[number] & { sockets?: Record<string, number[]> };
const rows = MANIFEST.rows as Row[];
const KINDS = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'];

describe("Astra's chess boards and pieces", () => {
  it('two boards at three levels, 24 piece designs at two, and no file missing or extra', () => {
    const want = [
      ...['chess-heartwood', 'chess-bonegarden'].flatMap((b) => [b, `${b}_lod1`, `${b}_lod2`]),
      ...['chess-heartwood', 'chess-bonegarden'].flatMap((b) =>
        ['white', 'black'].flatMap((s) => KINDS.flatMap((k) => [`${b}-${s}-${k}`, `${b}-${s}-${k}_lod1`])),
      ),
    ].map((f) => `${f}.glb`);
    expect(rows.map((r) => r.file).sort()).toEqual(want.sort());
    expect(
      fs
        .readdirSync(DIR)
        .filter((f) => f.endsWith('.glb'))
        .sort(),
    ).toEqual(want.sort());
  });

  for (const r of rows)
    it(`${r.file}: as delivered, one mesh, one PNG, no extensions`, () => {
      const b = fs.readFileSync(path.join(DIR, r.file));
      expect(b.length).toBe(r.bytes);
      expect(createHash('sha256').update(b).digest('hex')).toBe(r.sha256);
      const g = json(path.join(DIR, r.file));
      expect(g.meshes.length).toBe(1);
      expect(Object.keys(g.meshes[0]?.primitives[0]?.attributes ?? {}).sort()).toEqual([
        'COLOR_0',
        'NORMAL',
        'POSITION',
        'TEXCOORD_0',
      ]);
      expect((g.images ?? []).map((i) => i.mimeType)).toEqual(['image/png']);
      expect(g.extensionsUsed ?? []).toEqual([]);
      // every socket the manifest names is an empty at that place (scale = the radius, where given)
      for (const [name, [x, y, z, s]] of Object.entries(r.sockets ?? {})) {
        const n = g.nodes.find((o) => o.name === name);
        expect(n, name).toBeDefined();
        expect(n?.translation ?? [0, 0, 0], name).toEqual([x, y, z].map((v) => expect.closeTo(v ?? 0, 5)));
        if (s !== 1) expect(n?.scale?.[0], name).toBeCloseTo(s ?? 1, 5);
      }
    });

  it('the numbers docs/design/chess.md holds to: Heartwood a 0.42 m table, the Bone Garden a ground court', () => {
    const board = (id: string) => rows.find((r) => r.id === id && r.lod === 0) as Row;
    const hw = board('chess-heartwood'),
      bg = board('chess-bonegarden');
    expect([hw.square_m, hw.playing_y_m, hw.sockets?.square_a1]).toEqual([
      0.09,
      0.42,
      [-0.315, 0.42, -0.315, 1],
    ]);
    expect(hw.sockets?.seat_white?.slice(0, 3)).toEqual([0, 0.25, -0.55]);
    expect(hw.sockets?.seat_black?.slice(0, 3)).toEqual([0, 0.25, 0.55]);
    expect([bg.square_m, bg.playing_y_m, bg.sockets?.square_a1]).toEqual([1.8, 0, [-6.3, 0, -6.3, 1]]);
    expect(Object.keys(bg.sockets ?? {}).filter((k) => k.startsWith('rib_')).length).toBe(10);
    expect(bg.sockets?.seat_white).toBeUndefined();
    // the garden's pieces are obstacles a settler (r 0.3) can still pass between on neighbouring squares
    const radii = rows
      .filter((r) => r.id.startsWith('chess-bonegarden-') && r.lod === 0)
      .map((r) => r.obstacle_radius_m ?? 0);
    expect(1.8 - 2 * Math.max(...radii)).toBeGreaterThanOrEqual(0.6);
  });
});

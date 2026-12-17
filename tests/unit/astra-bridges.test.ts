// Astra's Batch 3c bridges (assets/src/astra/batch-3c-bridges, tools/assets/bridges.mjs, src/world/bridges.ts):
// every model she listed is built, matches her checksum list, keeps to its triangle budget, and meets the game's
// walking deck (deckHeight, src/core/paths.ts) at both ends, so what you see is what you walk on.
import fs from 'node:fs';
import { describe, it, expect } from 'vitest';
import { PATHS, deckHeight } from '../../src/core/paths.ts';
import MANIFEST from '../../assets/src/astra/batch-3c-bridges/manifest.json' with { type: 'json' };

type E = {
  id: string;
  file: string;
  lod: number;
  game_id: string;
  triangles: number;
  sha256?: string;
  span_m: number;
  deck_width_m: number;
  lod1_from_m: number;
  lod2_from_m: number;
  sockets: Record<string, number[]>;
};
const list = MANIFEST as unknown as E[];
const sums = new Map(
  fs
    .readFileSync('assets/src/astra/batch-3c-bridges/SHA256SUMS.txt', 'utf8')
    .trim()
    .split('\n')
    .map((l) => l.split(/\s+/))
    .map(([s, f]) => [f, s] as const),
);
const base = (f: string) => f.replace(/^Game\//, '');

describe("Astra's bridges", () => {
  it("twelve models, three levels for B1, B3 and each of B2's two states, all built, with the shared atlas", () => {
    expect(list).toHaveLength(12);
    for (const id of ['bridge-b1', 'bridge-repair-b2-broken', 'bridge-repair-b2-mended', 'bridge-b3'])
      expect(
        list
          .filter((e) => e.id === id)
          .map((e) => e.lod)
          .sort(),
      ).toEqual([0, 1, 2]);
    for (const e of list) expect(fs.existsSync(`assets/models/bridges/${base(e.file)}`), e.file).toBe(true);
    expect(fs.existsSync('assets/models/bridges/atlas.webp')).toBe(true);
  });

  it('her checksum list covers every model', () => {
    for (const e of list) {
      expect(sums.has(base(e.file)), e.file).toBe(true);
      if (e.sha256) expect(sums.get(base(e.file))).toBe(e.sha256);
    }
  });

  it('budgets: 8000 triangles up close, then 2500 and 700', () => {
    for (const e of list) expect(e.triangles, e.file).toBeLessThanOrEqual([8000, 2500, 700][e.lod] ?? 0);
    for (const e of list) expect([e.lod1_from_m, e.lod2_from_m]).toEqual([30, 70]);
  });

  it("each meets the game's deck: span, width, and both ends at the walking height", () => {
    for (const b of PATHS.bridges) {
      const mine = list.filter((e) => e.game_id === b.id);
      expect(mine.length, b.id).toBeGreaterThan(0);
      expect(b.b[1]).toBe(b.a[1]); // B due east of A: her +X walk line, no turn
      for (const e of mine) {
        const end = e.sockets['deck_b'] ?? [];
        expect(end[0], e.file).toBeCloseTo(b.b[0] - b.a[0], 2);
        expect(end[1], e.file).toBeCloseTo(deckHeight(b, 1) - deckHeight(b, 0), 2);
        expect(e.deck_width_m, e.file).toBeCloseTo(b.width, 2);
      }
    }
  });

  it("B2's two lamps are in both states, the goblins' two lanterns", () => {
    for (const e of list.filter((q) => q.game_id === 'b2-planks')) {
      expect(e.sockets['lamp']?.length, e.file).toBeGreaterThanOrEqual(3);
      expect(e.sockets['lamp.001']?.length, e.file).toBeGreaterThanOrEqual(3);
    }
  });
});

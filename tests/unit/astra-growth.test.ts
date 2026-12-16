// Astra's batch 2 v2, the small growth (assets/models/growth/, decisions 2026-12-16-visuals-astra-growth): our own
// checks of the delivered web build, read as data (Astra's scripts are never run). 49 ids at 3 levels of detail; one
// primitive, one non-metal double-sided material, painted (COLOR_0 normalised, UVs, a map); the map is one of four
// shared PNGs named by the start of their SHA-256, next to the files; budgets and heights as the manifest says.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module tool
import { glbJson } from '../../tools/assets/kits.mjs';
import MANIFEST from '../../assets/src/astra/batch-2/manifest.json' with { type: 'json' };

const DIR = 'assets/models/growth';
interface Row {
  id: string;
  file: string;
  lod: number;
  triangles: number;
  height_m: number;
  from_m: number | null;
  lod1_from_m: number | null;
  lod2_from_m: number | null;
  double_sided: boolean;
  material: string;
  paint_map: string;
  target_triangles: number | null;
}
interface Gltf {
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  animations?: unknown[];
  skins?: unknown[];
  buffers?: { uri?: string }[];
  images?: { uri?: string }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[];
  accessors: { count: number; min?: number[]; max?: number[]; normalized?: boolean }[];
  materials: { name: string; doubleSided?: boolean; pbrMetallicRoughness?: { metallicFactor?: number } }[];
  nodes: { name: string; mesh?: number; children?: number[] }[];
}
const ROWS = MANIFEST as Row[];
const PNGS = fs.readdirSync(DIR).filter((f) => f.endsWith('.png'));

describe('Astra batch 2: the small-growth files', () => {
  it('has 49 ids at 3 levels: 147 files and 4 shared paints, 4 MB in all', () => {
    expect(ROWS).toHaveLength(147);
    expect(new Set(ROWS.map((r) => r.id)).size).toBe(49);
    expect(
      fs
        .readdirSync(DIR)
        .filter((f) => f.endsWith('.glb'))
        .sort(),
    ).toEqual(ROWS.map((r) => r.file).sort());
    expect(PNGS).toHaveLength(4);
    const bytes = fs.readdirSync(DIR).reduce((n, f) => n + fs.statSync(`${DIR}/${f}`).size, 0);
    expect(bytes).toBeLessThan(4_000_000);
  });
  it('names each paint by its own SHA-256', () => {
    for (const f of PNGS) {
      const h = createHash('sha256')
        .update(fs.readFileSync(`${DIR}/${f}`))
        .digest('hex');
      expect(f).toBe(`paint-${h.slice(0, 20)}.png`);
    }
  });
  it('gives every id its switch distances, and nulls only as Astra says (both, on the far level)', () => {
    for (const r of ROWS.filter((r) => r.lod === 0)) {
      expect(r.lod1_from_m, r.id).toBeGreaterThan(0);
      if (r.lod2_from_m !== null) expect(r.lod2_from_m).toBeGreaterThan(r.lod1_from_m ?? 0);
      const far = ROWS.find((x) => x.id === r.id && x.lod === 2);
      expect(far?.from_m ?? null).toBe(r.lod2_from_m);
    }
    expect(ROWS.filter((r) => r.lod === 0 && r.lod2_from_m === null)).toHaveLength(12);
  });
  for (const r of ROWS)
    it(`${r.file}: plain, in budget, painted, double-sided`, () => {
      const g = glbJson(`${DIR}/${r.file}`) as Gltf;
      expect(g.extensionsUsed ?? []).toEqual([]);
      expect(g.extensionsRequired ?? []).toEqual([]);
      expect(g.animations ?? []).toEqual([]);
      expect(g.skins ?? []).toEqual([]);
      expect((g.buffers ?? []).filter((b) => b.uri)).toEqual([]);
      expect(g.images?.map((i) => i.uri)).toEqual([r.paint_map]);
      expect(PNGS).toContain(r.paint_map);
      expect(g.meshes).toHaveLength(1);
      expect(g.meshes[0]?.primitives).toHaveLength(1);
      const p = g.meshes[0]!.primitives[0]!;
      for (const a of ['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'])
        expect(Object.keys(p.attributes)).toContain(a);
      expect(g.accessors[p.attributes.COLOR_0 ?? 0]?.normalized ?? true).toBe(true);
      const tris = (g.accessors[p.indices ?? p.attributes.POSITION ?? 0]?.count ?? 0) / 3;
      expect(tris).toBe(r.triangles);
      if (r.target_triangles)
        expect(Math.abs(tris - r.target_triangles) / r.target_triangles).toBeLessThan(0.15);
      expect(g.materials).toHaveLength(1);
      expect(g.materials[0]?.name).toBe(r.material);
      expect(g.materials[0]?.doubleSided).toBe(r.double_sided);
      expect(g.materials[0]?.pbrMetallicRoughness?.metallicFactor ?? 1).toBe(0);
      expect(g.nodes.every((n) => !/light|camera/i.test(n.name))).toBe(true);
      const pos = g.accessors[p.attributes.POSITION ?? 0];
      if (r.lod === 0)
        expect(Math.abs((pos?.max?.[1] ?? 0) - (pos?.min?.[1] ?? 0) - r.height_m)).toBeLessThan(
          0.02 + r.height_m * 0.02,
        );
    });
});

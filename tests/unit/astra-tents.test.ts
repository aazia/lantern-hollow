// Astra's tent repaints (assets/src/astra/tents, made by Azia with Astra): every file her manifest lists is there,
// with exactly a canvas and a gear mesh, the triangles and height she reports, one embedded paint sheet and no
// extensions; the reduced levels keep LOD0's size. The game's tents.glb (tools/assets/tents.mjs) has every
// tent at three levels, door +Z, and tent.py's claim pieces.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import MANIFEST from '../../assets/src/astra/tents/manifest.json' with { type: 'json' };
import { TENT_SHAPES } from '../../shared/settler.ts';

interface Accessor {
  count: number;
  min?: number[];
  max?: number[];
}
interface Gltf {
  nodes: { name: string; mesh?: number; extras?: Record<string, unknown> }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[];
  accessors: Accessor[];
  images?: { mimeType?: string }[];
  extensionsUsed?: string[];
}
const DIR = 'assets/src/astra/tents';
const json = (file: string): Gltf => {
  const b = fs.readFileSync(file);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Gltf;
};
const meshOf = (g: Gltf, name: string) => {
  const n = g.nodes.find((x) => x.name === name);
  return n?.mesh === undefined ? undefined : g.meshes[n.mesh];
};
const tris = (g: Gltf, name: string) =>
  (meshOf(g, name)?.primitives ?? []).reduce((t, p) => t + (g.accessors[p.indices ?? -1]?.count ?? 0) / 3, 0);
/** World-space bounds of the named meshes (Astra's files have no node transforms). */
const bounds = (g: Gltf, names: string[]) => {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const n of names)
    for (const p of meshOf(g, n)?.primitives ?? []) {
      const a = g.accessors[p.attributes.POSITION ?? -1];
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k] ?? 0, a?.min?.[k] ?? 0);
        max[k] = Math.max(max[k] ?? 0, a?.max?.[k] ?? 0);
      }
    }
  return { min, max };
};

describe("Astra's tent repaints", () => {
  it('the manifest covers every shape at three levels, and no file is missing or extra', () => {
    const files = MANIFEST.tents.map((t) => t.file).sort();
    expect(files).toEqual(
      TENT_SHAPES.flatMap((s) => ['', '_lod1', '_lod2'].map((l) => `tent-${s}${l}.glb`)).sort(),
    );
    const onDisk = fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith('.glb'))
      .sort();
    expect(onDisk).toEqual(files);
  });

  for (const t of MANIFEST.tents)
    it(`${t.file}: canvas + gear, ${t.triangles} triangles, one PNG, no extensions, ${t.height_m.toFixed(2)} m tall`, () => {
      const g = json(path.join(DIR, t.file));
      expect(
        g.nodes
          .filter((n) => n.mesh !== undefined)
          .map((n) => n.name)
          .sort(),
      ).toEqual(['canvas', 'gear']);
      expect(tris(g, 'canvas')).toBe(t.canvas_triangles);
      expect(tris(g, 'gear')).toBe(t.gear_triangles);
      expect(g.extensionsUsed ?? []).toEqual([]);
      expect((g.images ?? []).map((i) => i.mimeType)).toEqual(['image/png']);
      for (const n of ['canvas', 'gear'])
        expect(Object.keys(meshOf(g, n)?.primitives[0]?.attributes ?? {}).sort()).toEqual([
          'COLOR_0',
          'NORMAL',
          'POSITION',
          'TEXCOORD_0',
        ]);
      const b = bounds(g, ['canvas', 'gear']);
      expect((b.max[1] ?? 0) - (b.min[1] ?? 0)).toBeCloseTo(t.height_m, 3); // Astra measures from the peg tips below ground
      expect(b.min[1]).toBeGreaterThan(-0.05); // on the ground at the origin
    });

  it('the reduced levels keep the full tent’s size (within 1 cm)', () => {
    for (const s of TENT_SHAPES) {
      const full = bounds(json(path.join(DIR, `tent-${s}.glb`)), ['canvas', 'gear']);
      for (const l of ['_lod1', '_lod2']) {
        const b = bounds(json(path.join(DIR, `tent-${s}${l}.glb`)), ['canvas', 'gear']);
        for (let k = 0; k < 3; k++) {
          expect(Math.abs((b.min[k] ?? 0) - (full.min[k] ?? 0)), `${s}${l}`).toBeLessThan(0.01);
          expect(Math.abs((b.max[k] ?? 0) - (full.max[k] ?? 0)), `${s}${l}`).toBeLessThan(0.01);
        }
      }
    }
  });

  it("the game's tents.glb has every tent at three levels, door +Z, plus the claim pieces", () => {
    const g = json('assets/models/tents.glb');
    const names = g.nodes.map((n) => n.name);
    for (const s of TENT_SHAPES)
      for (const part of ['canvas', 'gear'])
        for (const l of ['', '_lod1', '_lod2']) {
          const n = g.nodes.find((x) => x.name === `tent_${s}_${part}${l}`);
          expect(n, `tent_${s}_${part}${l}`).toBeDefined();
          expect(n?.extras?.door).toBe('+z');
        }
    for (const c of ['claim_flag', 'claim_peg', 'claim_stick']) expect(names).toContain(c);
    expect(new Set((g.images ?? []).map((i) => i.mimeType))).toEqual(new Set(['image/webp'])); // every paint sheet compressed
    expect([...(g.extensionsUsed ?? [])].sort()).toEqual([
      'EXT_meshopt_compression',
      'EXT_texture_webp',
      'KHR_mesh_quantization',
    ]);
  });
});

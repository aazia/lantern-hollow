// The Moonbell (decisions/2026-12-16-visuals-giants-batch-1.md): Astra's blue giant, standing where batch 1's red
// spotted giants stood. Exactly Astra's three files, plain glTF, 5.5 m above its pivot, with its markers at every level.
import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import MANIFEST from '../../assets/src/astra/moonbell/manifest.json' with { type: 'json' };

const DIR = 'assets/models/moonbell';
// level 0 is Astra's original: her 6,000-triangle level 0 lost the gill stripes, so it is not shipped
const LODS: [string, number][] = [
  ['_lod1', 2038],
  ['_lod2', 634],
];
const MARKS = [
  'gill',
  'gill.001',
  'gill.002',
  'stem',
  ...Array.from({ length: 8 }, (_, i) => `light_hook_0${i}`),
];
interface Gltf {
  extensionsUsed?: string[];
  images?: unknown[];
  nodes: { name: string; mesh?: number; translation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[];
  accessors: { count: number; min: number[]; max: number[] }[];
}
const gltf = (f: string): Gltf => {
  const b = fs.readFileSync(`${DIR}/${f}`),
    n = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + n).toString()) as Gltf;
};

describe('the Moonbell', () => {
  it("is Astra's original plus her levels 1 and 2, as her manifest lists them", () => {
    expect(fs.readdirSync(DIR).sort()).toEqual([
      'moonbell-original.glb',
      'moonbell_lod1.glb',
      'moonbell_lod2.glb',
    ]);
    for (const m of MANIFEST.filter((m) => m.lod > 0))
      expect(fs.statSync(`assets/models/${m.file}`).size, m.file).toBe(m.bytes);
    // the original is byte for byte the one Azia saw in the style test
    const h = crypto
      .createHash('sha256')
      .update(fs.readFileSync(`${DIR}/moonbell-original.glb`))
      .digest('hex');
    expect(h).toBe('b63f97a19554f5c4d44513c12523a916bea36c60deb85e8ab95a2b9a49455595');
  });
  it('the original: one painted mesh, 12,938 triangles, the same 5.5 m above the pivot', () => {
    const j = gltf('moonbell-original.glb'),
      p = j.meshes[0]?.primitives[0];
    expect(j.extensionsUsed ?? []).toEqual([]);
    expect(Object.keys(p?.attributes ?? {}).sort()).toEqual(['COLOR_0', 'NORMAL', 'POSITION']);
    expect((j.accessors[p?.indices ?? -1]?.count ?? 0) / 3).toBe(12938);
    const pos = j.accessors[p?.attributes.POSITION ?? -1];
    expect(pos?.max[1]).toBeCloseTo(5.505, 2);
    expect(pos?.min[1]).toBeCloseTo(-0.165, 2);
  });
  const base = gltf('moonbell_lod1.glb');
  for (const [l, tris] of LODS)
    it(`moonbell${l}: one painted mesh, ${tris} triangles, 5.5 m above the pivot, the same markers as level 1`, () => {
      const j = gltf(`moonbell${l}.glb`);
      expect(j.extensionsUsed ?? []).toEqual([]);
      expect(j.images ?? []).toEqual([]);
      expect(j.meshes).toHaveLength(1);
      const p = j.meshes[0]?.primitives ?? [];
      expect(p).toHaveLength(1);
      const at = p[0]?.attributes ?? {};
      expect(Object.keys(at).sort()).toEqual(['COLOR_0', 'NORMAL', 'POSITION']);
      expect((j.accessors[p[0]?.indices ?? -1]?.count ?? 0) / 3).toBe(tris);
      const pos = j.accessors[at.POSITION ?? -1];
      expect(pos?.max[1]).toBeCloseTo(5.505, 2);
      expect(pos?.min[1]).toBeCloseTo(-0.165, 2);
      const marks = j.nodes.filter((n) => n.mesh === undefined);
      expect(marks.map((n) => n.name).sort()).toEqual([...MARKS].sort());
      for (const n of marks) {
        const b = base.nodes.find((x) => x.name === n.name);
        expect(n.translation ?? [0, 0, 0], n.name).toEqual(b?.translation ?? [0, 0, 0]);
        expect(n.scale ?? [1, 1, 1], n.name).toEqual(b?.scale ?? [1, 1, 1]);
      }
      expect(marks.find((n) => n.name === 'stem')?.scale?.[0]).toBeCloseTo(1.35, 2);
    });
});

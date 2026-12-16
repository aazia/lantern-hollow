// Astra's batch 1 giant mushrooms (assets/models/giants/, decisions 2026-12-16-visuals-astra-giants): our own checks
// of the delivered files, read as data (Astra's check script is never run). Each of the 7 ids comes at 3 levels of
// detail within budget; plain glTF (no extensions, scripts, external files, rigs or animations); the attributes and
// markers the game uses; 20 m tall from a foot at the origin; markers identical across levels.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module tool
import { glbJson } from '../../tools/assets/kits.mjs';

const DIR = 'assets/models/giants';
const IDS = ['dome-a', 'dome-b', 'dome-c', 'spotted', 'parasol', 'bell', 'funnel'];
const LODS = [
  ['', 6000],
  ['_lod1', 2000],
  ['_lod2', 600],
] as const;
interface Gltf {
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  animations?: unknown[];
  skins?: unknown[];
  buffers?: { uri?: string }[];
  images?: { uri?: string; mimeType?: string; bufferView?: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[];
  accessors: { count: number; min?: number[]; max?: number[]; type: string }[];
  materials: { pbrMetallicRoughness?: { metallicFactor?: number; baseColorTexture?: unknown } }[];
  nodes: { name: string; translation?: number[]; scale?: number[] }[];
}
const read = (id: string, lod: string): Gltf => glbJson(`${DIR}/giant-mushroom-${id}${lod}.glb`) as Gltf;
const tris = (g: Gltf) =>
  g.meshes.reduce(
    (n, m) =>
      n +
      m.primitives.reduce(
        (k, p) => k + (g.accessors[p.indices ?? p.attributes.POSITION ?? 0]?.count ?? 0) / 3,
        0,
      ),
    0,
  );
const markers = (g: Gltf) =>
  Object.fromEntries(
    g.nodes
      .filter((n) => /^(stem|gill|light_hook_)/.test(n.name))
      .map((n) => [n.name, [...(n.translation ?? [0, 0, 0]), ...(n.scale ?? [1, 1, 1])]]),
  );

describe('Astra batch 1: the giant mushroom files', () => {
  it('has exactly the 21 files: 7 ids at 3 levels of detail, each under 400 KB', () => {
    const want = IDS.flatMap((id) => LODS.map(([l]) => `giant-mushroom-${id}${l}.glb`)).sort();
    expect(fs.readdirSync(DIR).sort()).toEqual(want);
    for (const f of want) expect(fs.statSync(`${DIR}/${f}`).size, f).toBeLessThan(400_000);
  });
  for (const id of IDS)
    it(`${id}: plain, in budget, painted, 20 m from the foot, with the same markers at every level`, () => {
      const base = markers(read(id, ''));
      for (const [lod, target] of LODS) {
        const g = read(id, lod);
        expect(g.extensionsUsed ?? [], lod).toEqual([]);
        expect(g.extensionsRequired ?? []).toEqual([]);
        expect(g.animations ?? []).toEqual([]);
        expect(g.skins ?? []).toEqual([]);
        // everything is inside the file: no external buffers or images
        expect([...(g.buffers ?? []), ...(g.images ?? [])].filter((x) => x.uri)).toEqual([]);
        expect((g.images ?? []).every((i) => i.mimeType === 'image/jpeg' || i.mimeType === 'image/png')).toBe(
          true,
        );
        expect(g.meshes).toHaveLength(1);
        expect(Math.abs(tris(g) - target) / target, `${id}${lod} triangles`).toBeLessThan(0.15);
        const attrs = Object.keys(g.meshes[0]?.primitives[0]?.attributes ?? {});
        for (const a of ['POSITION', 'NORMAL', 'COLOR_0', 'TEXCOORD_0'])
          expect(attrs, `${id}${lod}`).toContain(a);
        expect(g.materials).toHaveLength(1);
        expect(g.materials[0]?.pbrMetallicRoughness?.metallicFactor).toBe(0);
        expect(g.materials[0]?.pbrMetallicRoughness?.baseColorTexture).toBeTruthy();
        const pos = g.accessors[g.meshes[0]?.primitives[0]?.attributes.POSITION ?? 0];
        expect(pos?.min?.[1], 'foot on the ground').toBeCloseTo(0, 2);
        expect(pos?.max?.[1], '20 m tall').toBeCloseTo(20, 1);
        const m = markers(g);
        expect(m, `${id}${lod} markers match level 0`).toEqual(base);
        for (const v of m.stem?.slice(0, 3) ?? [1])
          expect(Math.abs(v), 'stem marker at the foot').toBeLessThan(1e-6);
        expect(Object.keys(m).filter((k) => k.startsWith('light_hook_'))).toHaveLength(8);
        expect(Object.keys(m).some((k) => k === 'gill')).toBe(true);
      }
    });
});

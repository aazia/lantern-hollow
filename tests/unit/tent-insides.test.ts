// The furniture inside the tents (src/world/tentInsides.ts): Astra's layouts fit each tent and keep the sit spot
// clear, the detail levels switch at the data's distances, the matrices follow the tent's place, turn and scale,
// and a whole camp costs at most 8 draws. Plus her files (assets/src/astra/tent-insides) against her manifest.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';
import { INSIDE_ITEMS, TentInsides, insideLevel, insideMatrices } from '../../src/world/tentInsides.ts';
import { TENT_LAYOUTS, frogSpot, layoutSpot, type PlacedTent } from '../../src/world/tent-layouts.ts';
import { TENT_RULES, type TentKit } from '../../src/world/tents.ts';
import { TENT_SHAPES } from '../../shared/settler.ts';
import MANIFEST from '../../assets/src/astra/tent-insides/manifest.json' with { type: 'json' };

const furniture = (shape: (typeof TENT_SHAPES)[number]) =>
  TENT_LAYOUTS.layouts[shape].filter((p) => p.id.startsWith('tent-insides-'));

describe('tent furniture', () => {
  it('every tent has the four pieces, inside its footprint, clear of the sit spot', () => {
    for (const s of TENT_SHAPES) {
      const items = furniture(s);
      expect(items.map((p) => p.id.replace('tent-insides-', '')).sort(), s).toEqual([...INSIDE_ITEMS].sort());
      const r = TENT_RULES.shapes[s];
      for (const p of items) {
        const [x = 0, , z = 0] = p.position;
        expect(Math.abs(x), `${s} ${p.id}`).toBeLessThanOrEqual(r.footprint[0] ?? 0);
        expect(Math.abs(z), `${s} ${p.id}`).toBeLessThanOrEqual(r.footprint[1] ?? 0);
        if (p.id !== 'tent-insides-mat')
          // the mat lies flat under the bedroll; the rest must leave room to sit
          expect(Math.hypot(x - r.sit.x, z - r.sit.z), `${s} ${p.id} vs sit`).toBeGreaterThan(0.25);
      }
    }
  });

  it('switches to LOD1 and then disappears at the data’s distances, times the tent’s scale', () => {
    const [near, far] = TENT_LAYOUTS.insideLod;
    for (const s of [1, 2.2]) {
      expect(insideLevel(near * s - 0.01, s)).toBe(0);
      expect(insideLevel(near * s + 0.01, s)).toBe(1);
      expect(insideLevel(far * s + 0.01, s)).toBeNull();
    }
  });

  it('follows the tent’s place, turn and scale', () => {
    const t: PlacedTent = { x: 10, y: 2, z: 5, yaw: Math.PI / 2, scale: 2, shape: 'ridge' };
    const all = insideMatrices([t], { x: 10, y: 3, z: 6 });
    const stool = furniture('ridge').find((p) => p.id === 'tent-insides-stool');
    const m = all.get('stool')?.[0];
    expect(m).toBeDefined();
    const p = new THREE.Vector3().setFromMatrixPosition(m ?? new THREE.Matrix4());
    const [lx = 0, , lz = 0] = stool?.position ?? [];
    // a quarter turn about +Y takes local (x, z) to (z, −x), then the tent's scale and place
    expect(p.x).toBeCloseTo(10 + 2 * lz, 5);
    expect(p.z).toBeCloseTo(5 - 2 * lx, 5);
    expect(p.y).toBeCloseTo(2, 5);
    expect(new THREE.Vector3().setFromMatrixScale(m ?? new THREE.Matrix4()).x).toBeCloseTo(
      2 * (stool?.scale[0] ?? 0),
      5,
    );
  });

  it('a camp of 30 tents costs at most 8 draws, and far tents none', () => {
    const kit: TentKit = {};
    for (const i of INSIDE_ITEMS)
      for (const l of ['', '_lod1']) kit[`inside_${i}${l}`] = new THREE.BoxGeometry();
    const f = new TentInsides(kit);
    const tents: PlacedTent[] = Array.from({ length: 30 }, (_, i) => ({
      x: (i % 6) * 6,
      y: 0,
      z: Math.floor(i / 6) * 6,
      yaw: i,
      scale: 1,
      shape: TENT_SHAPES[i % 3] ?? 'ridge',
    }));
    f.setTents(tents);
    f.update({ x: 15, y: 1, z: 12 });
    expect(f.draws()).toBeGreaterThan(0);
    expect(f.draws()).toBeLessThanOrEqual(8);
    expect(f.group.children.length).toBe(8);
    f.update({ x: 500, y: 1, z: 500 });
    expect(f.draws()).toBe(0);
  });

  it('?props=old (a tents file with no furniture) draws none and doesn’t fail', () => {
    const f = new TentInsides({});
    f.setTents([{ x: 0, y: 0, z: 0, yaw: 0, scale: 1, shape: 'dome' }]);
    f.update({ x: 1, y: 1, z: 1 });
    expect(f.draws()).toBe(0);
  });
});

interface Gltf {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number }[] }[];
  accessors: { count: number }[];
  images?: { mimeType?: string }[];
  extensionsUsed?: string[];
}
const json = (file: string): Gltf => {
  const b = fs.readFileSync(file);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Gltf;
};

describe("Astra's tent furniture files", () => {
  it('the manifest lists LOD0 and LOD1 of the four pieces, and the folder holds exactly those', () => {
    expect(MANIFEST.items.map((i) => i.file).sort()).toEqual(
      INSIDE_ITEMS.flatMap((i) => [`tent-insides-${i}.glb`, `tent-insides-${i}_lod1.glb`]).sort(),
    );
    expect(
      fs
        .readdirSync('assets/src/astra/tent-insides')
        .filter((f) => f.endsWith('.glb'))
        .sort(),
    ).toEqual(MANIFEST.items.map((i) => i.file).sort());
  });

  for (const it_ of MANIFEST.items)
    it(`${it_.file}: one mesh, ${it_.triangles} triangles, one PNG, no extensions`, () => {
      const g = json(`assets/src/astra/tent-insides/${it_.file}`);
      const meshes = g.nodes.filter((n) => n.mesh !== undefined);
      expect(meshes.map((n) => n.name)).toEqual([it_.id]);
      const prim = g.meshes[meshes[0]?.mesh ?? -1]?.primitives[0];
      expect((g.accessors[prim?.indices ?? -1]?.count ?? 0) / 3).toBe(it_.triangles);
      expect(Object.keys(prim?.attributes ?? {}).sort()).toEqual([
        'COLOR_0',
        'NORMAL',
        'POSITION',
        'TEXCOORD_0',
      ]);
      expect((g.images ?? []).map((i) => i.mimeType)).toEqual(['image/png']);
      expect(g.extensionsUsed ?? []).toEqual([]);
    });

  it("the game's tents.glb has every piece at both levels", () => {
    const names = json('assets/models/tents.glb').nodes.map((n) => n.name);
    for (const i of INSIDE_ITEMS) for (const l of ['', '_lod1']) expect(names).toContain(`inside_${i}${l}`);
  });

  it("frogSpot: the pad beside the door, turned and moved with the tent (client's frog card uses this)", () => {
    for (const shape of TENT_SHAPES) {
      const pad = TENT_LAYOUTS.layouts[shape].find((p) => p.id === 'frog-pad');
      expect(pad, shape).toBeDefined();
      // unturned at the origin: exactly the layout's spot
      const at0 = frogSpot(shape, { x: 0, y: 0, z: 0, yaw: 0, scale: 1 });
      expect([at0.x, at0.z]).toEqual([pad?.position[0], pad?.position[2]]);
      // outside the door (+Z) and to its side
      expect(at0.z, shape).toBeGreaterThan(0.8);
      expect(Math.abs(at0.x), shape).toBeGreaterThan(0.25);
      // a tent turned half round at (10, 2, 5): the spot turns with it, the same distance from the tent
      const t = { x: 10, y: 2, z: 5, yaw: Math.PI, scale: 1 };
      const s = frogSpot(shape, t);
      expect(s.x).toBeCloseTo(10 - at0.x, 6);
      expect(s.z).toBeCloseTo(5 - at0.z, 6);
      expect(s.y).toBeCloseTo(2, 6);
    }
    expect(layoutSpot('ridge', 'nothing-here', { x: 0, y: 0, z: 0, yaw: 0, scale: 1 })).toBeNull();
  });
});

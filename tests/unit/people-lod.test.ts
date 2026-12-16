// People's levels of detail: which level a distance picks (with hysteresis), which pieces each level keeps,
// and the index ranges built over one shared vertex buffer (src/assembly/lod.js, src/creatures/lod.js).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOD, lodFor } from '../../src/creatures/lod.js';
import { buildLods, keepsPiece, setLod } from '../../src/assembly/lod.js';

describe('lodFor', () => {
  const [d1, d2, d3] = LOD.distances as [number, number, number];
  const h = LOD.hysteresis;
  it('picks a level by distance', () => {
    expect(lodFor(1, 0)).toBe(0);
    expect(lodFor(d1 + 0.1, 0)).toBe(1);
    expect(lodFor(d2 + 0.1, 0)).toBe(2);
    expect(lodFor(d3 + 0.1, 0)).toBe(3);
  });
  it('does not flicker at a boundary: coming back needs to be the hysteresis closer', () => {
    expect(lodFor(d1 - h / 2, 1)).toBe(1);
    expect(lodFor(d1 - h - 0.1, 1)).toBe(0);
    expect(lodFor(d2 - h / 2, 2)).toBe(2);
    expect(lodFor(1, 3)).toBe(0);
  });
});

describe('keepsPiece', () => {
  const cfg = { dropBelow: [0, 0.1, 0.2], eyes: [true, true, false] };
  it('keeps everything at level 0, drops small pieces further out, and eyes as configured', () => {
    expect(keepsPiece({ type: 'keys.ring', tris: 10, r: 0.01 }, 0, cfg, 1)).toBe(true);
    expect(keepsPiece({ type: 'keys.ring', tris: 10, r: 0.01 }, 1, cfg, 1)).toBe(false);
    expect(keepsPiece({ type: 'hat.flower', tris: 10, r: 0.15 }, 1, cfg, 1)).toBe(true);
    expect(keepsPiece({ type: 'hat.flower', tris: 10, r: 0.15 }, 2, cfg, 1)).toBe(false);
    expect(keepsPiece({ type: 'eye.almond', tris: 10, r: 0.01 }, 1, cfg, 1)).toBe(true);
    expect(keepsPiece({ type: 'eye.almond', tris: 10, r: 0.01 }, 2, cfg, 1)).toBe(false);
  });
});

/** A skinned "person": a big sphere (body) and a tiny box (a ring), merged and welded as mergeCharacter does. */
function person() {
  const big = new THREE.SphereGeometry(0.5, 48, 32).toNonIndexed();
  const small = new THREE.BoxGeometry(0.02, 0.02, 0.02).toNonIndexed();
  for (const g of [big, small]) {
    g.deleteAttribute('uv');
    const n = g.attributes.position!.count;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4));
    g.setAttribute(
      'skinWeight',
      new THREE.Float32BufferAttribute(
        new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)),
        4,
      ),
    );
  }
  const geo = mergeVertices(mergeGeometries([big, small]));
  geo.userData.sources = [
    { type: 'body', tris: big.attributes.position!.count / 3, r: 0.5 },
    { type: 'keys.ring', tris: small.attributes.position!.count / 3, r: 0.017 },
  ];
  const bone = new THREE.Bone(),
    root = new THREE.Object3D(),
    mesh = new THREE.SkinnedMesh(geo, new THREE.MeshLambertMaterial());
  root.add(bone, mesh);
  mesh.bind(new THREE.Skeleton([bone]));
  return {
    root,
    mesh,
    bigTris: big.attributes.position!.count / 3,
    smallTris: small.attributes.position!.count / 3,
  };
}

describe('buildLods and setLod', () => {
  it('builds three index ranges over the same vertices, each smaller, the small piece dropped beyond level 0', async () => {
    const { root, mesh, bigTris, smallTris } = person();
    const vertices = mesh.geometry.attributes.position!.count;
    await buildLods(root, {
      keep: [1, 0.35, 0.12],
      error: [0, 0.01, 0.03],
      dropBelow: [0, 0.06, 0.15],
      eyes: [true, true, true],
    });
    const r = mesh.userData.lod as [number, number][];
    expect(r).toHaveLength(3);
    expect(r[0]).toEqual([0, (bigTris + smallTris) * 3]);
    expect(r[1]![1]).toBeLessThan(bigTris * 3 * 0.75); // the error limit keeps a smooth sphere above the target
    expect(r[2]![1]).toBeLessThan(r[1]![1]);
    expect(r[2]![1]).toBeGreaterThan(0);
    expect(mesh.geometry.attributes.position!.count).toBe(vertices); // no new vertices: skin weights stay valid
    expect(mesh.geometry.drawRange).toMatchObject({ start: 0, count: r[0]![1] });
    // the ring's vertices sit after the body's: no level-1 triangle uses them
    const idx = mesh.geometry.index!.array,
      ringFrom = Math.min(...Array.from(idx.slice(bigTris * 3, (bigTris + smallTris) * 3)));
    expect(Math.max(...Array.from(idx.slice(r[1]![0], r[1]![0] + r[1]![1])))).toBeLessThan(ringFrom);
  });
  it('switches draw ranges, and hides at level 3 or off screen', async () => {
    const { root, mesh } = person();
    await buildLods(root, {
      keep: [1, 0.35, 0.12],
      error: [0, 0.01, 0.03],
      dropBelow: [0, 0.06, 0.15],
      eyes: [true, true, true],
    });
    const r = mesh.userData.lod as [number, number][];
    setLod(root, 2);
    expect(mesh.geometry.drawRange).toMatchObject({ start: r[2]![0], count: r[2]![1] });
    expect(mesh.visible).toBe(true);
    setLod(root, 3);
    expect(mesh.visible).toBe(false);
    setLod(root, 1, false);
    expect(mesh.visible).toBe(false);
    setLod(root, 0);
    expect(mesh.visible).toBe(true);
    expect(mesh.geometry.drawRange).toMatchObject({ start: 0, count: r[0]![1] });
  });
});

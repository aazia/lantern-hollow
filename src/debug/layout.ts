// Test-only (?shot): a fingerprint of the world as built, for tests/e2e/layout.spec.mjs, the safety net for moving the
// world's layout into src/core (architecture step 2). Everything placed comes from one seeded random stream, so the
// order of draws is behaviour (§19.5): any change to what is built, or in what order, changes some group's hash.
// Hashed here, in the page, so only short strings cross to the test.
import type * as THREE from 'three';
import { colliders } from '../render/materials.ts';
import { scene } from '../render/renderer.ts';
import { H } from '../world/terrain.ts';
import { G } from '../state.ts';
import PLACES from '../../content/world/places.json';

/** FNV-1a over numbers rounded to 1e-4 (so float noise below that can't flip a hash), fed one at a time. */
class Hash {
  private h = 0x811c9dc5;
  add(n: number): void {
    const s = String(Math.round(n * 1e4));
    let h = this.h;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    this.h = Math.imul(h ^ 44, 0x01000193); // separator
  }
  addAll(a: ArrayLike<number>, n = a.length): void {
    for (let i = 0; i < n; i++) this.add(a[i] ?? 0);
  }
  get hex(): string {
    return (this.h >>> 0).toString(16).padStart(8, '0');
  }
}

/** Every instanced prop's matrices, and every other mesh's world position, in scene order. */
function sceneSide(root: THREE.Object3D): { instanced: string; meshes: string; nInst: number; nMesh: number } {
  const inst = new Hash(),
    mesh = new Hash();
  let nInst = 0,
    nMesh = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (m.isInstancedMesh) {
      nInst++;
      // everything built, not what the quality setting draws (low quality draws half the grass: src/render/quality.ts)
      const built = m.instanceMatrix.count;
      inst.add(built);
      inst.addAll(m.instanceMatrix.array, built * 16);
    } else if ((o as THREE.Mesh).isMesh) {
      nMesh++;
      const e = o.matrixWorld.elements;
      mesh.addAll([e[12] ?? 0, e[13] ?? 0, e[14] ?? 0]);
    }
  });
  return { instanced: inst.hex, meshes: mesh.hex, nInst, nMesh };
}

export interface LayoutPrint {
  colliders: string;
  heights: string;
  places: string;
  land: { instanced: string; meshes: string; nInst: number; nMesh: number };
  reef: { instanced: string; meshes: string; nInst: number; nMesh: number } | null;
}

export function layoutPrint(): LayoutPrint {
  const col = new Hash();
  for (const c of colliders) col.addAll(c);
  const hts = new Hash();
  for (let x = -60; x <= 60; x += 2) for (let z = -30; z <= 150; z += 2) hts.add(H(x, z));
  const pl = new Hash();
  for (const p of PLACES.places) pl.addAll([p.x, p.z]);
  return {
    colliders: col.hex,
    heights: hts.hex,
    places: pl.hex,
    land: sceneSide(scene),
    reef: G.UW ? sceneSide(G.UW.S) : null,
  };
}

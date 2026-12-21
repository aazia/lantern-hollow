// The pool of point lights assigned to the nearest glowing anchors.
// (Split from the single-file client in P2; behaviour unchanged.)
import { eyePos } from '../player/view.ts';
import type * as THREE from 'three';
import { T } from '../world/terrain.ts';
import { anchors, type Anchor } from './materials.ts';
import { scene } from './renderer.ts';

let pool: THREE.PointLight[], poolA: Anchor[];
export function assignLights(): void {
  const cp = eyePos();
  poolA = anchors
    .map((a): [Anchor, number] => [a, a.p.distanceToSquared(cp)])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 8)
    .map((a) => a[0]);
}
export function initLights1(): void {
  // light pool
  pool = [...Array(8)].map(() => {
    const L = new T.PointLight(0xffffff, 0, 10, 1.6);
    scene.add(L);
    return L;
  });
  poolA = [];
}
export { pool, poolA };

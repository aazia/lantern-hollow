// The pool of point lights assigned to the nearest glowing anchors.
// (Split from the single-file client in P2; behaviour unchanged.)
import { T } from '../world/terrain.js';
import { anchors } from './materials.js';
import { camera, scene } from './renderer.js';

let pool, poolA;
export function assignLights() {
  const cp = camera.position;
  poolA = anchors
    .map((a) => [a, a.p.distanceToSquared(cp)])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 8)
    .map((a) => a[0]);
}
export function initLights1() {
  // light pool
  pool = [...Array(8)].map(() => {
    const L = new T.PointLight(0xffffff, 0, 10, 1.6);
    scene.add(L);
    return L;
  });
  poolA = [];
}
export { pool, poolA };

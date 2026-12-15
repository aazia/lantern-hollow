// Shared creature animation: walking, head-watching, angle helpers, shared temporaries.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { camera } from '../render/renderer.ts';
import { T, V, clamp } from '../world/terrain.ts';
import { G } from '../state.ts';

let tmpV: THREE.Vector3, camF: THREE.Vector3, tV2: THREE.Vector3;
/** A creature with legs, arms, a body and a head that walks and turns to watch the player. */
export interface Walker {
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  body: THREE.Object3D;
  head: THREE.Object3D;
  lantern?: THREE.Object3D | null;
  phase: number;
  yaw: number;
}
export function angWrap(a: number): number {
  while (a > Math.PI) a -= 6.283;
  while (a < -Math.PI) a += 6.283;
  return a;
}
export function walkAnim(b: Walker, moving: boolean, dt: number, t: number): void {
  const sw = moving ? Math.sin(b.phase) : 0;
  const [l0, l1] = limbs(b.legs),
    [a0, a1] = limbs(b.arms);
  l0.rotation.x = sw * 0.7;
  l1.rotation.x = -sw * 0.7;
  a0.rotation.x = -sw * 0.5;
  a1.rotation.x = b.lantern ? -0.5 + sw * 0.15 : sw * 0.5;
  b.body.position.y = moving ? Math.abs(Math.cos(b.phase)) * 0.035 : Math.sin(t * 2 + b.phase) * 0.008;
  b.body.rotation.z = moving ? Math.sin(b.phase) * 0.06 : 0;
}
/** Left and right limb of a pair (every creature here has both). */
export function limbs(p: THREE.Object3D[]): [THREE.Object3D, THREE.Object3D] {
  const [a, b] = p;
  if (!a || !b) throw new Error('a limb pair is missing');
  return [a, b];
}
export function headWatch(
  b: Walker,
  dt: number,
  t: number,
  dP: number,
  o: { x: number; z: number },
  base = 0,
): boolean {
  const pp = camera.position;
  let hy = base + Math.sin(t * 0.7 + b.phase) * 0.4;
  const watch = dP < 6;
  if (watch) hy = clamp(angWrap(Math.atan2(pp.x - o.x, pp.z - o.z) - b.yaw), -1.1, 1.1);
  b.head.rotation.y += (hy - b.head.rotation.y) * Math.min(1, dt * 4);
  return watch;
}
/** Where a creature's hand is (arm i), in world space. */
export function handW(f: Walker, i: number): THREE.Vector3 {
  const arm = f.arms[i];
  if (!arm) throw new Error('no such arm');
  arm.updateMatrixWorld(true);
  return arm.localToWorld(V(0, -0.29, 0));
}
export function initAnim1(): void {
  // ===== creature updates =====
  tmpV = new T.Vector3();
  camF = new T.Vector3();
  tV2 = new T.Vector3();
  G.tagWho = null;
  G.tagT = 0;
  G.chimeT = 0;
  G.danceT = 0;
  G.danceI = 0;
}
export { tmpV, camF, tV2 };

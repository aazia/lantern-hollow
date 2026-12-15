// Shared creature animation: walking, head-watching, angle helpers, shared temporaries.
// (Split from the single-file client in P2; behaviour unchanged.)
import type * as THREE from 'three';
import { camera } from '../render/renderer.ts';
import { T, V, clamp } from '../world/terrain.ts';
import { G } from '../state.ts';

let tmpV: THREE.Vector3, camF: THREE.Vector3, tV2: THREE.Vector3, handW;
export function angWrap(a) {
  while (a > Math.PI) a -= 6.283;
  while (a < -Math.PI) a += 6.283;
  return a;
}
export function walkAnim(b, moving, dt, t, sp) {
  const sw = moving ? Math.sin(b.phase) : 0;
  b.legs[0].rotation.x = sw * 0.7;
  b.legs[1].rotation.x = -sw * 0.7;
  b.arms[0].rotation.x = -sw * 0.5;
  b.arms[1].rotation.x = b.lantern ? -0.5 + sw * 0.15 : sw * 0.5;
  b.body.position.y = moving ? Math.abs(Math.cos(b.phase)) * 0.035 : Math.sin(t * 2 + b.phase) * 0.008;
  b.body.rotation.z = moving ? Math.sin(b.phase) * 0.06 : 0;
}
export function headWatch(b, dt, t, dP, o, base = 0) {
  const pp = camera.position;
  let hy = base + Math.sin(t * 0.7 + b.phase) * 0.4;
  const watch = dP < 6;
  if (watch) hy = clamp(angWrap(Math.atan2(pp.x - o.x, pp.z - o.z) - b.yaw), -1.1, 1.1);
  b.head.rotation.y += (hy - b.head.rotation.y) * Math.min(1, dt * 4);
  return watch;
}
export function initAnim1() {
  // ===== creature updates =====
  tmpV = new T.Vector3();
  camF = new T.Vector3();
  tV2 = new T.Vector3();
  G.tagWho = null;
  G.tagT = 0;
  G.chimeT = 0;
  G.danceT = 0;
  G.danceI = 0;
  handW = (f, i) => {
    f.arms[i].updateMatrixWorld(true);
    return f.arms[i].localToWorld(V(0, -0.29, 0));
  };
}
export { tmpV, camF, tV2, handW };

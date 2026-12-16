// The player: position and view, mode (land / underwater), collision.
// (Split from the single-file client in P2; behaviour unchanged.)
import { colliders } from '../render/materials.ts';
import { type Collider, fromCircles, pushOut } from '../core/collide.ts';
import { H, WY, rx } from '../world/terrain.ts';
import { ARRIVAL } from '../../shared/places.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';

let P: {
    x: number;
    z: number;
    y: number;
    vx: number;
    vz: number;
    vy: number;
    ground: boolean;
    bob: number;
    eye: number;
  },
  U: { x: number; y: number; z: number; vx: number; vy: number; vz: number },
  inWater: () => boolean;
/** Push o out of every collider (r: its radius) and keep it inside the world (src/core/collide.ts). */
export function collide(o: { x: number; z: number }, r: number): void {
  pushOut(o, r, worldColliders());
}
// the colliders the world builders pushed, as data; rebuilt only if the list changes (it's filled once, at build)
let asData: Collider[] = [];
let from: unknown = null,
  n = -1;
function worldColliders(): Collider[] {
  if (from !== colliders || n !== colliders.length) {
    asData = fromCircles(colliders);
    from = colliders;
    n = colliders.length;
  }
  return asData;
}
/** For tests and tools: the world's colliders as data (content/world/colliders.json is generated from this). */
export const collidersData = (): Collider[] => worldColliders();
export function initPlayer1(): void {
  // player
  // you arrive where the server places new settlers (shared/places.ts ARRIVAL), the bank the world keeps clear
  P = { x: ARRIVAL.x, z: ARRIVAL.z, y: 0, vx: 0, vz: 0, vy: 0, ground: true, bob: 0, eye: CONFIG.camera.eye };
  P.y = H(P.x, P.z);
  G.yaw = Math.atan2(-(rx(80) - P.x), -(80 - P.z));
  G.pitch = 0.08;
  G.started = false;
  G.ui = 'none';
  G.mode = 'land';
  G.fading = false;
  G.UW = null;
  G.diveCool = 0;
  U = { x: 0, y: 9, z: 62, vx: 0, vy: 0, vz: 0 };
  inWater = () => H(P.x, P.z) < WY - 0.12;
}
export { P, U, inWater };

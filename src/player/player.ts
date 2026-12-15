// The player: position and view, mode (land / underwater), collision.
// (Split from the single-file client in P2; behaviour unchanged.)
import { colliders } from '../render/materials.ts';
import { H, WY, ZMAX, clamp, rw, rx } from '../world/terrain.ts';
import { G } from '../state.ts';

let EYE: number,
  CROUCH: number,
  P: {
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
  inWater: () => boolean,
  keys: Record<string, boolean>;
/** Push o out of every collider (r: its radius) and keep it inside the world. */
export function collide(o: { x: number; z: number }, r: number): void {
  for (const c of colliders) {
    const dx = o.x - c[0],
      dz = o.z - c[1],
      rr = c[2] + r,
      d2 = dx * dx + dz * dz;
    if (d2 < rr * rr && d2 > 1e-6) {
      const d = Math.sqrt(d2);
      o.x = c[0] + (dx / d) * rr;
      o.z = c[1] + (dz / d) * rr;
    }
  }
  const c = rx(o.z);
  o.x = clamp(o.x, c - 38, c + 38);
  o.z = clamp(o.z, -ZMAX, ZMAX);
}
export function initPlayer1(): void {
  // player
  EYE = 0.92;
  CROUCH = 0.5;
  P = { x: 0, z: 118, y: 0, vx: 0, vz: 0, vy: 0, ground: true, bob: 0, eye: 0.92 };
  P.x = rx(118) - (rw(118) + 3);
  P.y = H(P.x, P.z);
  G.yaw = Math.atan2(-(rx(80) - P.x), -(80 - P.z));
  G.pitch = 0.08;
  G.started = false;
  G.locked = false;
  G.drag = false;
  G.mode = 'land';
  G.fading = false;
  G.UW = null;
  G.diveCool = 0;
  U = { x: 0, y: 9, z: 62, vx: 0, vy: 0, vz: 0 };
  inWater = () => H(P.x, P.z) < WY - 0.12;
  keys = {};
}
export { EYE, CROUCH, P, U, inWater, keys };

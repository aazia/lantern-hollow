// Walking on land and turning (CLAUDE.md §3): ←/→ turn the view, ↑ walks forward (Shift runs), double-tap ↑ jumps,
// ↓ crouches. No strafing, no walking backwards, no mouse-look: pitch only changes when diving or surfacing.
import { hungerSlow } from './body.ts';
import { waterG } from '../audio/audio.ts';
import { camera } from '../render/renderer.ts';
import { ripple } from '../world/riverLife.ts';
import { H, WY, lerp, rx } from '../world/terrain.ts';
import { ctl } from './keys.ts';
import { P, collide, inWater } from './player.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';

let turnV = 0;

/** ←/→: ease the turning speed toward the held direction and turn the view (land and underwater). */
export function turn(dt: number): void {
  const C = CONFIG.controls;
  turnV = lerp(turnV, -ctl.state.turn * C.turnSpeed, 1 - Math.exp(-dt * C.turnEase));
  if (Math.abs(turnV) < 1e-4 && ctl.state.turn === 0) turnV = 0;
  G.yaw += turnV * dt;
}

/** One frame of the player on land, once the game has started. */
export function stepLand(dt: number): void {
  const c = ctl.state;
  turn(dt);
  // ↓ in the river dives instead (src/player/input.ts), so crouching is on dry ground only
  const crouch = c.down && !inWater();
  const run = c.run && !crouch;
  const wet = H(P.x, P.z) < WY;
  const M = CONFIG.move,
    cam = CONFIG.camera;
  const sp = (run ? M.run : M.walk) * (wet ? M.wade : 1) * (crouch ? M.crouch : 1) * hungerSlow();
  P.eye = lerp(P.eye, crouch ? cam.crouchEye : cam.eye, 1 - Math.exp(-dt * cam.eyeEase));
  const mz = c.forward ? 1 : 0;
  const fx = -Math.sin(G.yaw),
    fz = -Math.cos(G.yaw),
    k = 1 - Math.exp(-dt * M.accel);
  P.vx = lerp(P.vx, fx * mz * sp, k);
  P.vz = lerp(P.vz, fz * mz * sp, k);
  P.x += P.vx * dt;
  P.z += P.vz * dt;
  collide(P, 0.3);
  const fl = Math.max(H(P.x, P.z), WY - 0.35);
  // always take the double-tap, so one made in mid-air doesn't fire on landing
  if (ctl.takeJump() && P.ground && !crouch) {
    P.vy = CONFIG.jump.speed;
    P.ground = false;
  }
  P.vy -= CONFIG.jump.gravity * dt;
  P.y += P.vy * dt;
  if (P.y <= fl) {
    P.y = fl;
    P.vy = 0;
    P.ground = true;
  }
  const v = Math.hypot(P.vx, P.vz);
  P.bob += dt * v * cam.bobRate;
  camera.position.set(P.x, P.y + P.eye + Math.sin(P.bob) * cam.bobAmount * Math.min(v, 1), P.z);
  if (wet && v > 0.5 && Math.sin(P.bob * 0.5) > 0.97) ripple(P.x, P.z, 0.35);
  if (waterG) waterG.gain.value = 0.06 + 0.5 * Math.exp(-Math.abs(P.x - rx(P.z)) / 8);
}

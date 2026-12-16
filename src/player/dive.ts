// Diving into the reef world, surfacing, and swimming.
// (Split from the single-file client in P2; behaviour unchanged.)
import { actx, master, noise, setAudioUW, soundOn } from '../audio/audio.ts';
import { camera } from '../render/renderer.ts';
import { fade, fadeT } from '../ui/dom.ts';
import { setAct, setHud } from '../ui/hud.ts';
import { SURF, buildUW, uwH } from '../world/reef.ts';
import { splash } from '../world/riverLife.ts';
import { lerp } from '../world/terrain.ts';
import { jv } from './input.ts';
import { P, U, keys } from './player.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';

// diving
export function dive() {
  if (G.fading || G.mode !== 'land') return;
  G.fading = true;
  splash(P.x, P.z, 40, 1);
  fadeT.textContent = 'The water world';
  fade.classList.add('on');
  if (soundOn && actx) noise(0.8, 500, 0.6, 0.3, 0, master);
  setAct();
  setTimeout(() => {
    if (!G.UW) G.UW = buildUW();
    G.mode = 'uw';
    U.x = 0;
    U.y = 9;
    U.z = 62;
    U.vx = U.vy = U.vz = 0;
    G.yaw = 0;
    G.pitch = -0.12;
    setAudioUW(true);
    setHud();
    G.tagT = 0;
    fade.classList.remove('on');
    G.fading = false;
    setAct();
  }, 650);
}
export function surface() {
  if (G.fading || G.mode !== 'uw') return;
  G.fading = true;
  fadeT.textContent = 'Lantern Hollow';
  fade.classList.add('on');
  setAct();
  setTimeout(() => {
    G.mode = 'land';
    P.vy = 2.5;
    P.ground = false;
    G.pitch = 0.05;
    G.diveCool = 1.2;
    setAudioUW(false);
    setHud();
    G.tagT = 0;
    fade.classList.remove('on');
    G.fading = false;
    splash(P.x, P.z, 30, 0.8);
    setAct();
  }, 650);
}
export function swim(dt: number, t: number): void {
  const fast = keys.ShiftLeft || keys.ShiftRight,
    sp = fast ? CONFIG.move.swimFast : CONFIG.move.swim;
  const mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - jv.y,
    mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + jv.x,
    my = (keys.Space ? 1 : 0) - (keys.KeyC || keys.ControlLeft ? 1 : 0);
  const cp = Math.cos(G.pitch),
    fx = -Math.sin(G.yaw) * cp,
    fy = Math.sin(G.pitch),
    fz = -Math.cos(G.yaw) * cp,
    k = 1 - Math.exp(-dt * 2.5);
  U.vx = lerp(U.vx, (fx * mz + Math.cos(G.yaw) * mx) * sp, k);
  U.vy = lerp(U.vy, (fy * mz + my * 0.8) * sp, k);
  U.vz = lerp(U.vz, (fz * mz - Math.sin(G.yaw) * mx) * sp, k);
  U.x += U.vx * dt;
  U.y += U.vy * dt;
  U.z += U.vz * dt;
  const r = Math.hypot(U.x, U.z);
  if (r > 100) {
    U.x *= 100 / r;
    U.z *= 100 / r;
  }
  U.y = Math.max(U.y, uwH(U.x, U.z) + 0.7);
  if (U.y > SURF - 1.2 && !G.fading) surface();
  camera.position.set(U.x, U.y + Math.sin(t * 0.8) * 0.08, U.z);
}

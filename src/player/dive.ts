// Diving into the reef world, surfacing, and swimming.
// Underwater (CLAUDE.md §3): ↑ swims forward, ←/→ turn, double-tap and hold ↑ rises, ↓ sinks; swimming up to the
// top surfaces you.
import { actx, master, noise, setAudioUW, soundOn } from '../audio/audio.ts';
import { camera } from '../render/renderer.ts';
import { fade, fadeT } from '../ui/dom.ts';
import { setHud } from '../ui/hud.ts';
import { SURF, buildUW, uwH } from '../world/reef.ts';
import { splash } from '../world/riverLife.ts';
import { lerp, withSeed } from '../world/terrain.ts';
import { ctl } from './keys.ts';
import { turn } from './move.ts';
import { P, U } from './player.ts';
import { G } from '../state.ts';
import { CONFIG } from '../config.ts';

/** The reef's own seed: it's built on the first dive, the same every session (decisions 2026-12-17-client-reef-seed). */
export const REEF_SEED = 20261216;
/** The reef world, built on first need from its own seeded stream. */
export function reef(): NonNullable<typeof G.UW> {
  G.UW ??= withSeed(REEF_SEED, buildUW);
  return G.UW;
}

// diving
export function dive() {
  if (G.fading || G.mode !== 'land') return;
  G.fading = true;
  splash(P.x, P.z, 40, 1);
  fadeT.textContent = 'The water world';
  fade.classList.add('on');
  if (soundOn && actx) noise(0.8, 500, 0.6, 0.3, 0, master);
  setTimeout(() => {
    reef();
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
  }, 650);
}
export function surface() {
  if (G.fading || G.mode !== 'uw') return;
  G.fading = true;
  fadeT.textContent = 'Lantern Hollow';
  fade.classList.add('on');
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
  }, 650);
}
export function swim(dt: number, t: number): void {
  const c = ctl.state;
  turn(dt);
  ctl.takeJump(); // underwater the double-tap means rise (c.rise), not jump
  const sp = c.run ? CONFIG.move.swimFast : CONFIG.move.swim;
  const mz = c.forward ? 1 : 0,
    mx = 0,
    my = (c.rise ? 1 : 0) - (c.down ? 1 : 0);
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

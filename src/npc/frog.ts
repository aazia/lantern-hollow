// The frog by your tent (npcs.md §5.9): props' model (src/world/tentFrog.ts), drawn with each standing tent in
// src/player/camps.ts and found with tentFrogOf. Not solid. Space in front of your own frog, within talk range,
// opens its help card (src/ui/frog.ts). No frog (no standing tent, or its model didn't load): ⚙ → Help still works.
import * as THREE from 'three';
import { myCamp, tentFrogOf } from '../player/camps.ts';
import { playFrog } from '../world/tentFrog.ts';
import { P } from '../player/player.ts';
import { CONFIG } from '../config.ts';
import { G } from '../state.ts';

const W = new THREE.Vector3();

/** Your own frog, if your tent stands and it's drawn. */
export function myFrog(): THREE.Object3D | null {
  const c = myCamp();
  return c?.tent ? tentFrogOf(c.playerId) : null;
}

let hops = 0;
/** The frog's farewell is closed: it hops home (to its pad by your tent), if it is drawn. */
export function frogHop(): void {
  hops++;
  const f = myFrog();
  if (f) playFrog(f, 'hop');
}
/** For tests: how many times the frog was sent home. */
export const frogHops = (): number => hops;

/** Where your frog sits on the ground (its pad's centre), or null. */
export function frogPos(): { x: number; z: number } | null {
  const f = myFrog();
  if (!f) return null;
  f.getWorldPosition(W);
  return { x: W.x, z: W.z };
}

/** Ground distance from you to your frog (Infinity without one). */
export function frogDistance(): number {
  const f = frogPos();
  return f ? Math.hypot(f.x - P.x, f.z - P.z) : Infinity;
}

/** Within talk range and in front of you (as Space picks a person). */
export function frogInFront(): boolean {
  const f = G.mode === 'land' ? frogPos() : null;
  if (!f) return false;
  const dx = f.x - P.x,
    dz = f.z - P.z,
    d = Math.hypot(dx, dz);
  if (d > CONFIG.controls.talkRange) return false;
  return d < 0.3 || (dx * -Math.sin(G.yaw) + dz * -Math.cos(G.yaw)) / d >= 0.5;
}

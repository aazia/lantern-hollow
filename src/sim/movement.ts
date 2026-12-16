// Server-side sanity check for player movement (§13.1): no teleporting, no leaving the world.
// Pure: positions and times in, a verdict out.
import { WORLD } from '../../shared/world.ts';
import { keepInWorld, pushOut, type Collider } from '../core/collide.ts';

/** The game pushes out of colliders itself (same function): a correction smaller than this is float noise, and the
 *  client's pose stands, so nobody snaps for nothing. */
const NOISE_M = 0.05;

export interface Pose {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface MoveVerdict {
  /** The pose the server accepts (may be pulled back toward the previous pose). */
  pose: Pose;
  /** true when the server changed what the client sent; the client should snap gently to `pose`. */
  corrected: boolean;
}

/** Extra metres allowed on top of speed × time, for network jitter. */
const SLACK_M = 1.5;
/** Ignore gaps longer than this when computing allowed distance (a long pause isn't permission to teleport). */
const MAX_DT_S = 1;

export function checkMove(
  prev: Pose & { atMs: number },
  next: Pose,
  nowMs: number,
  /** The world's colliders (shared/colliders.ts) and the body's radius. Without them, only speed and the world's edge.
   *  `maxSpeed` lowers the cap (weak after the bedside scene, src/sim/bedside.ts). */
  world?: { colliders: readonly Collider[]; radius: number; maxSpeed?: number },
): MoveVerdict {
  const dt = Math.min(MAX_DT_S, Math.max(0, (nowMs - prev.atMs) / 1000));
  const allowed = Math.min(WORLD.maxSpeed, world?.maxSpeed ?? WORLD.maxSpeed) * dt + SLACK_M;
  const dx = next.x - prev.x;
  const dz = next.z - prev.z;
  const dist = Math.hypot(dx, dz);
  let { x, z } = next;
  let corrected = false;
  if (dist > allowed) {
    const k = allowed / dist;
    x = prev.x + dx * k;
    z = prev.z + dz * k;
    corrected = true;
  }
  // Out of trees and big mushrooms, and inside the river corridor (src/core/collide.ts, the game's own rules). The
  // feet's height goes too, so a banded collider (a bridge rail) stops you on the deck but not swimming under it.
  const y = clamp(next.y, -50, 100);
  const o = { x, z, y };
  if (world) pushOut(o, world.radius, world.colliders);
  else keepInWorld(o);
  if (Math.hypot(o.x - x, o.z - z) > NOISE_M) {
    x = o.x;
    z = o.z;
    corrected = true;
  }
  return { pose: { x, y, z, rotY: next.rotY }, corrected };
}

export function distance2d(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

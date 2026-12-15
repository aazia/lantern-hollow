// Server-side sanity check for player movement (§13.1): no teleporting, no leaving the world.
// Pure: positions and times in, a verdict out.
import { WORLD } from '../../shared/world.ts';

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

export function checkMove(prev: Pose & { atMs: number }, next: Pose, nowMs: number): MoveVerdict {
  const dt = Math.min(MAX_DT_S, Math.max(0, (nowMs - prev.atMs) / 1000));
  const allowed = WORLD.maxSpeed * dt + SLACK_M;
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
  const cx = clamp(x, -WORLD.halfWidth, WORLD.halfWidth);
  const cz = clamp(z, -WORLD.halfLength, WORLD.halfLength);
  if (cx !== x || cz !== z) corrected = true;
  return { pose: { x: cx, y: clamp(next.y, -50, 100), z: cz, rotY: next.rotY }, corrected };
}

export function distance2d(a: { x: number; z: number }, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

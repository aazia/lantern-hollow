// The third-person camera's boom (decisions/2026-12-17-visuals-third-person.md): from a pivot just above your eye, it
// reaches back along the view and stops short of anything solid in the way, so the camera never sits inside a stem,
// a cap, a tent, the ground or a bridge deck. Too short a boom (in a thicket, against a wall) is first person again.
// Pure: the world comes in as plain data (colliders, caps, ground and deck heights).
import type { Collider } from './collide.ts';

export const BOOM = {
  /** How far back the camera sits when nothing is in the way, m. */
  length: 2.2,
  /** The pivot above your eye, m: the camera looks over your head, not through it. */
  up: 0.5,
  /** The camera keeps this far from anything solid, m. */
  clear: 0.25,
  /** Above the ground and decks by at least this much, m. */
  aboveGround: 0.2,
  /** Shorter than this and it's first person again, m. */
  minLength: 0.9,
  /** How finely the boom is tested along its length, m. */
  step: 0.05,
} as const;

/** How far the camera sits and when it gives up (first person). */
export interface Rig {
  length: number;
  up: number;
  minLength: number;
}
/** The high view (Azia: almost bird's-eye, the default): about 6 m back and 4.5 m up, looking down 35 degrees. */
export const HIGH = { length: 7.5, up: 0.5, minLength: 1.2, pitch: -0.61 } as const;

/** A giant's cap as the camera sees it: the underside's centre and radius; solid from there up to `thick` above. */
export interface Cap {
  x: number;
  y: number;
  z: number;
  r: number;
}
export interface BoomWorld {
  colliders: readonly Collider[];
  caps: readonly Cap[];
  /** The ground's height. */
  height: (x: number, z: number) => number;
  /** A deck's height at (x, z) within reach of y (bridges, cave sills), or -Infinity. */
  deck: (x: number, z: number, y: number) => number;
}
export interface BoomResult {
  x: number;
  y: number;
  z: number;
  /** How long the boom is, m (0: first person). */
  length: number;
}

/** A banded collider (a bridge's rails: feet from y0 to y1) is solid from y0 to a body's height above y1. */
const BODY = 1.0;
/** Distance from a point to a collider's edge in x, z (negative inside), or Infinity if y is outside its band. */
function gapTo(c: Collider, x: number, y: number, z: number): number {
  if ((c.y0 !== undefined && y < c.y0) || (c.y1 !== undefined && y > c.y1 + BODY)) return Infinity;
  if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) - c.r;
  const s = Math.sin(c.rotY),
    k = Math.cos(c.rotY),
    dx = x - c.x,
    dz = z - c.z,
    lx = Math.abs(dx * k - dz * s) - c.hw,
    lz = Math.abs(dx * s + dz * k) - c.hd;
  return lx > 0 || lz > 0 ? Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) : Math.max(lx, lz);
}
/** A cap is solid from its underside to this share of its radius above it. */
const CAP_THICK = 0.45;

/** Whether a camera at (x, y, z) would be in or too near something. */
export function boomBlocked(x: number, y: number, z: number, w: BoomWorld): boolean {
  if (y < w.height(x, z) + BOOM.aboveGround) return true;
  const d = w.deck(x, z, y);
  if (d > -Infinity && y < d + BOOM.aboveGround && y > d - 0.6) return true;
  for (const c of w.colliders) if (gapTo(c, x, y, z) < BOOM.clear) return true;
  for (const c of w.caps)
    if (y > c.y - BOOM.clear && y < c.y + c.r * CAP_THICK + BOOM.clear && Math.hypot(x - c.x, z - c.z) < c.r + BOOM.clear)
      return true;
  return false;
}

/**
 * Where the third-person camera goes for an eye at `eye` looking along yaw and pitch (the game's: yaw 0 looks along
 * -z, pitch up is positive): back along the view from a pivot rig.up above the eye, as far as rig.length or until
 * something is in the way. Shorter than rig.minLength: first person (the eye itself, length 0).
 */
export function boomCamera(eye: { x: number; y: number; z: number }, yaw: number, pitch: number, w: BoomWorld, rig: Rig = BOOM): BoomResult {
  const cp = Math.cos(pitch),
    // the view looks along (-sin yaw cos p, sin p, -cos yaw cos p); the boom reaches the other way
    bx = Math.sin(yaw) * cp,
    by = -Math.sin(pitch),
    bz = Math.cos(yaw) * cp;
  const px = eye.x,
    py = eye.y + rig.up,
    pz = eye.z;
  // only what the boom could reach
  const reach = rig.length + BOOM.clear;
  const near = (x: number, z: number, r: number) => Math.hypot(x - px, z - pz) < reach + r;
  w = {
    ...w,
    colliders: w.colliders.filter((c) => near(c.x, c.z, c.kind === 'circle' ? c.r : Math.hypot(c.hw, c.hd))),
    caps: w.caps.filter((c) => near(c.x, c.z, c.r)),
  };
  // the pivot itself in something (under a low cap): no room for a boom
  if (boomBlocked(px, py, pz, w)) return { ...eye, length: 0 };
  let free = 0;
  for (let d = BOOM.step; d <= rig.length + 1e-9; d += BOOM.step) {
    if (boomBlocked(px + bx * d, py + by * d, pz + bz * d, w)) break;
    free = d;
  }
  if (free < rig.minLength) return { ...eye, length: 0 };
  return { x: px + bx * free, y: py + by * free, z: pz + bz * free, length: free };
}

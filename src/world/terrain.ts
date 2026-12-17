// The seeded random stream (call order is behaviour), noise, the terrain height and river, the clearings.
// (Split from the single-file client in P2; behaviour unchanged.)
import * as THREE_ from 'three';
import {
  WATER_Y,
  Z_MAX,
  bankDistance as bankD,
  clamp,
  fbm,
  inClearing as inClear,
  inVillage,
  heightAt as H,
  lerp,
  riverW as rw,
  riverX as rx,
  sstep,
  vn,
} from '../core/terrain.ts';
// the ground itself is pure and shared with the server (src/core/terrain.ts)
export { H, fbm, vn };

/** A point beside the river: [x, z]. */
export type Pt = [number, number];
/** A colour as three numbers (linear, may exceed 1 for glow). */
export type RGB = [number, number, number];

let T: typeof THREE_,
  seed: number,
  ACCS: RGB[],
  ACC: string,
  WY: number,
  ZMAX: number,
  SZ: number,
  SX: number,
  COMM: Pt,
  STALLS: Pt[],
  DANCE: Pt,
  PLAZA: Pt;

/** The world's one seeded random stream: every call advances it, so call order is behaviour. */
function R(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rand(a: number, b: number): number {
  return a + (b - a) * R();
}
/**
 * Run a build on its own seeded stream, then put the world's stream back as it was. For things built later than the
 * world (the reef, on the first dive): their layout is then the same every session, and building them doesn't shift
 * what the running world draws next.
 */
function withSeed<V>(s: number, build: () => V): V {
  const keep = seed;
  seed = s;
  try {
    return build();
  } finally {
    seed = keep;
  }
}
/** A random element (from the seeded stream). Arrays passed here are never empty. */
function pick<E>(a: readonly E[]): E {
  return a[Math.floor(R() * a.length)] as E;
}
/** a[i], for an index the code knows is in range (throws if it isn't, rather than going on with undefined). */
function at<E>(a: readonly E[], i: number): E {
  const e = a[i];
  if (e === undefined) throw new Error(`index ${i} out of range (${a.length})`);
  return e;
}
/** sRGB hex (or a number) to a linear colour, times m. */
function C(h: THREE_.ColorRepresentation, m = 1): THREE_.Color {
  return new T.Color(h).convertSRGBToLinear().multiplyScalar(m);
}
function V(x?: number, y?: number, z?: number): THREE_.Vector3 {
  return new T.Vector3(x, y, z);
}
/** The accent palette at hue h (0..1, wraps): teal, violet, coral. */
function pal(h: number): RGB {
  h = (((h % 1) + 1) % 1) * 3;
  const i = Math.floor(h),
    f = h - i,
    a = at(ACCS, i),
    b = at(ACCS, (i + 1) % 3);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
/** A point d metres from the water's edge on side s (-1 left bank, 1 right bank). */
function side(s: number, z: number, d: number): Pt {
  return [rx(z) + s * (rw(z) + d), z];
}
/** A random point on a bank, dmin..dmax from the water, outside the clearings: [x, z, side]. */
function bankPt(dmin: number, dmax: number, z0?: number, s0?: number): [number, number, number] {
  let r: [number, number, number] = [0, 0, 0]; // always replaced: the loop runs at least once
  for (let k = 0; k < 16; k++) {
    const z = z0 ?? rand(-175, 175),
      s = s0 ?? (R() < 0.5 ? -1 : 1);
    const x = rx(z) + s * (rw(z) + rand(dmin, dmax));
    r = [x, z, s];
    if (!inClear(x, z)) break;
  }
  return r;
}
/** How far from the river line the bank rises out of the water at z on side s. */
function edgeD(z: number, s: number): number {
  for (let d = 0; d < 5; d += 0.15) {
    const [x] = side(s, z, d);
    if (H(x, z) > WY + 0.12) return d;
  }
  return 5;
}
export function initTerrain1(): void {
  T = THREE_;
  seed = 20261215;
  // accent palette (decision 2026-12-15: rainbow toned down to teal / violet / coral accents)
  ACCS = [
    [0.3, 0.85, 0.95],
    [0.62, 0.45, 1],
    [1, 0.55, 0.7],
  ];
  ACC =
    'vec3 acc(float h){h=fract(h)*3.;vec3 a=vec3(.3,.85,.95),b=vec3(.62,.45,1.),c=vec3(1.,.55,.7);return h<1.?mix(a,b,h):h<2.?mix(b,c,h-1.):mix(c,a,h-2.);}';
  WY = WATER_Y;
  ZMAX = Z_MAX;
  SZ = 118;
  SX = 0;
  SX = rx(SZ) - (rw(SZ) + 3);
  // clearings: the fairy glade (left bank) and the goblin village (right bank)
  COMM = side(-1, 104.5, 3.6);
  // stall 0 is Bernardo's (content/world/places.json bernardo-stand): moved 1 m toward the river from
  // side(-1, 99.5, 7.5) to make room for the bringer's bottle home (Azia, 2026-12-16)
  STALLS = [[-8.9, 99.3], side(-1, 95, 10)];
  DANCE = side(-1, 90, 6.8);
  PLAZA = side(1, 70.5, 5);
}
export {
  T,
  R,
  withSeed,
  at,
  lerp,
  rand,
  clamp,
  pick,
  sstep,
  C,
  V,
  pal,
  ACC,
  rx,
  rw,
  WY,
  ZMAX,
  SZ,
  SX,
  side,
  bankD,
  inVillage,
  inClear,
  COMM,
  STALLS,
  DANCE,
  PLAZA,
  bankPt,
  edgeD,
};

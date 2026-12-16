// The seeded random stream (call order is behaviour), noise, the terrain height and river, the clearings.
// (Split from the single-file client in P2; behaviour unchanged.)
import * as THREE_ from 'three';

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
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function rand(a: number, b: number): number {
  return a + (b - a) * R();
}
function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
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
function sstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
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
/** The river's centre line x at z, and its half-width. */
function rx(z: number): number {
  return Math.sin(z * 0.045) * 9 + Math.sin(z * 0.013 + 1) * 14;
}
function rw(z: number): number {
  return 5.5 + 2.5 * Math.sin(z * 0.031 + 2) + 1.5 * Math.sin(z * 0.07);
}
/** A point d metres from the water's edge on side s (-1 left bank, 1 right bank). */
function side(s: number, z: number, d: number): Pt {
  return [rx(z) + s * (rw(z) + d), z];
}
function bankD(x: number, z: number): number {
  return Math.abs(x - rx(z)) - rw(z);
}
function inGlade(x: number, z: number): boolean {
  return z > 84 && z < 110 && x < rx(z) && bankD(x, z) > -0.5 && bankD(x, z) < 15;
}
function inVillage(x: number, z: number): boolean {
  return z > 59 && z < 83 && x > rx(z) && bankD(x, z) > -0.5 && bankD(x, z) < 14;
}
function inClear(x: number, z: number): boolean {
  return inGlade(x, z) || inVillage(x, z) || Math.hypot(x - (rx(118) - (rw(118) + 3)), z - 118) < 6;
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
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function vn(x: number, y: number): number {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = x - ix,
    fy = y - iy,
    ux = fx * fx * (3 - 2 * fx),
    uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), ux), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy);
}
export function fbm(x: number, y: number): number {
  let v = 0,
    a = 0.5;
  for (let i = 0; i < 4; i++) {
    v += a * vn(x, y);
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return v / 0.9375;
}
/** Terrain height at (x, z). */
export function H(x: number, z: number): number {
  const d = Math.abs(x - rx(z)),
    w = rw(z);
  let h = fbm(x * 0.04 + 10, z * 0.04) * 3.2 - 0.3 + fbm(x * 0.18, z * 0.18) * 0.7;
  h += Math.pow(Math.max(0, d - 26), 1.25) * 0.35;
  return lerp(h, -2.3 - fbm(x * 0.1, z * 0.1) * 0.6, sstep(w + 3.5, w - 0.5, d));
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
  WY = -0.8;
  ZMAX = 140;
  SZ = 118;
  SX = 0;
  SX = rx(SZ) - (rw(SZ) + 3);
  // clearings: the fairy glade (left bank) and the goblin village (right bank)
  COMM = side(-1, 104.5, 3.6);
  STALLS = [side(-1, 99.5, 7.5), side(-1, 95, 10)];
  DANCE = side(-1, 90, 6.8);
  PLAZA = side(1, 70.5, 5);
}
export {
  T,
  R,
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

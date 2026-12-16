// The ground (architecture step 2): the terrain height, the river line and the water, as pure functions. No three.js,
// no DOM, no randomness, so the server (Workers) and the game compute the same ground. Moved verbatim from
// src/world/terrain.ts, which re-exports them; float order is behaviour (the movement golden checks it).
import { TERRAIN_DATA } from './terrain-data.ts';

/** The water surface's height; ground below it is river or shallows. */
export const WATER_Y = -0.8;
/** The world runs from -Z_MAX to Z_MAX along the river. */
export const Z_MAX = 140;
/** How far from the river line (x) the world goes, on either side. */
export const CORRIDOR = 38;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
}
export function sstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
/** The river's centre line x at z, and its half-width. */
export function riverX(z: number): number {
  return Math.sin(z * 0.045) * 9 + Math.sin(z * 0.013 + 1) * 14;
}
export function riverW(z: number): number {
  return 5.5 + 2.5 * Math.sin(z * 0.031 + 2) + 1.5 * Math.sin(z * 0.07);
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
/**
 * The hills and dells (content/world/terrain.json) at (x, z), `bank` metres from the water's edge: a sum of smooth
 * bumps h·(1 − t²)², faded to 0 near the water and near every place, so bridges, the river and places stay put.
 */
export function lift(x: number, z: number, bank: number): number {
  const T = TERRAIN_DATA;
  const fb = sstep(T.bank.from, T.bank.to, bank);
  if (fb <= 0) return 0;
  let v = 0;
  for (const k of T.hills) {
    const dx = x - k.x,
      dz = z - k.z;
    if (Math.abs(dx) >= k.r || Math.abs(dz) >= k.r) continue;
    const t2 = (dx * dx + dz * dz) / (k.r * k.r);
    if (t2 < 1) v += k.h * (1 - t2) * (1 - t2);
  }
  if (v === 0) return 0;
  let f = fb;
  for (const p of T.flat) {
    const dx = x - p.x,
      dz = z - p.z;
    if (Math.abs(dx) >= T.places.outer || Math.abs(dz) >= T.places.outer) continue;
    f *= sstep(T.places.inner, T.places.outer, Math.hypot(dx, dz));
  }
  return v * f;
}
/** Terrain height at (x, z). */
export function heightAt(x: number, z: number): number {
  const d = Math.abs(x - riverX(z)),
    w = riverW(z);
  let h = fbm(x * 0.04 + 10, z * 0.04) * 3.2 - 0.3 + fbm(x * 0.18, z * 0.18) * 0.7;
  h += Math.pow(Math.max(0, d - 26), 1.25) * 0.35;
  h += lift(x, z, d - w);
  return lerp(h, -2.3 - fbm(x * 0.1, z * 0.1) * 0.6, sstep(w + 3.5, w - 0.5, d));
}
/** Whether (x, z) is under water: the river and its shallows. */
export function isWater(x: number, z: number): boolean {
  return heightAt(x, z) < WATER_Y;
}

/** How far (x, z) is from the water's edge (negative in the river). */
export function bankDistance(x: number, z: number): number {
  return Math.abs(x - riverX(z)) - riverW(z);
}
/** The clearings, where nothing grows and nobody may camp: the glade (the fae's dance), the goblins' village, and the
 *  arrival bank. */
export function inGlade(x: number, z: number): boolean {
  return z > 84 && z < 110 && x < riverX(z) && bankDistance(x, z) > -0.5 && bankDistance(x, z) < 15;
}
export function inVillage(x: number, z: number): boolean {
  return z > 59 && z < 83 && x > riverX(z) && bankDistance(x, z) > -0.5 && bankDistance(x, z) < 14;
}
export function inClearing(x: number, z: number): boolean {
  return (
    inGlade(x, z) || inVillage(x, z) || Math.hypot(x - (riverX(118) - (riverW(118) + 3)), z - 118) < 6
  );
}

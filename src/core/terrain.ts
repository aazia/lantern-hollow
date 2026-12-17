// The ground (architecture step 2): the terrain height, the river line and the water, as pure functions. No three.js,
// no DOM, no randomness, so the server (Workers) and the game compute the same ground. Moved verbatim from
// src/world/terrain.ts, which re-exports them; float order is behaviour (the movement golden checks it).
import { TERRAIN_DATA } from './terrain-data.ts';
import { type Site, siteDistance, siteWeight } from './clearings.ts';
import { type Pond, POND_REACH, pondGround, pondPlace } from './ponds.ts';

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
/** The land before any site is levelled (and before the river cuts it). */
function landAt(x: number, z: number, d: number, w: number): number {
  let h = fbm(x * 0.04 + 10, z * 0.04) * 3.2 - 0.3 + fbm(x * 0.18, z * 0.18) * 0.7;
  h += Math.pow(Math.max(0, d - 26), 1.25) * 0.35;
  return h + lift(x, z, d - w);
}
/** Each site's level: the land at its centre (worked out once). */
const levels = new Map<string, number>();
function levelOf(s: Site): number {
  let y = levels.get(s.id);
  if (y === undefined) {
    y = landAt(s.x, s.z, Math.abs(s.x - riverX(s.z)), riverW(s.z));
    levels.set(s.id, y);
  }
  return y;
}
/** The ponds (content/world/ponds.json), carved in by src/core/ponds.ts. */
export const PONDS: readonly Pond[] = TERRAIN_DATA.ponds as Pond[];
/** The pond at (x, z) (inside its rim, or within `pad` m of it), if any. */
export function pondAt(x: number, z: number, pad = 0): Pond | undefined {
  return PONDS.find((p) => pondPlace(p, x, z).out < pad);
}
/** Whether (x, z) is in a pond: inside its rim or the rim's first 0.3 m, or lower than the water within 1 m of it
 *  (the wading gap's ramp). Nothing grows there and nobody camps there. */
export function inPond(x: number, z: number): boolean {
  if (pondAt(x, z, 0.3)) return true;
  const p = pondAt(x, z, POND_REACH);
  return p !== undefined && heightAt(x, z) < p.water + 0.05;
}
/** The sites (content/world/clearings.json): the chess boards' clearings. */
export const SITES: readonly Site[] = TERRAIN_DATA.sites as Site[];
/** Terrain height at (x, z). Inside a site the land is level (src/core/clearings.ts), easing back over its edge. */
export function heightAt(x: number, z: number): number {
  const d = Math.abs(x - riverX(z)),
    w = riverW(z);
  let h = landAt(x, z, d, w);
  // a site's level eases out before the shallows (within 5.5 m of the water the land is as it was), so nothing near
  // the water moves above or below it, and the world's seeded placement, which skips spots under water, is unchanged
  const nearWater = sstep(w + 3.5, w + 5.5, d);
  if (nearWater > 0)
    for (const s of SITES) {
      if (Math.abs(x - s.x) > 40 || Math.abs(z - s.z) > 40) continue;
      const k = siteWeight(s, x, z) * nearWater;
      if (k > 0) h = lerp(h, levelOf(s), k);
    }
  for (const p of PONDS) if (Math.abs(x - p.x) < p.a + POND_REACH + 1 && Math.abs(z - p.z) < p.a + POND_REACH + 1) h = pondGround(p, x, z, h);
  return lerp(h, -2.3 - fbm(x * 0.1, z * 0.1) * 0.6, sstep(w + 3.5, w - 0.5, d));
}
/** The terrain as it was before any site was levelled: things a site moved (a tree standing back) work out their seeded
 * choices from here, so the world's stream is unchanged (decisions/2026-12-17-visuals-chess-sites.md). */
export function baseHeightAt(x: number, z: number): number {
  const d = Math.abs(x - riverX(z)),
    w = riverW(z);
  return lerp(landAt(x, z, d, w), -2.3 - fbm(x * 0.1, z * 0.1) * 0.6, sstep(w + 3.5, w - 0.5, d));
}
/** Whether (x, z) is inside a site, or within `pad` of one. */
export function inSite(x: number, z: number, pad = 0): boolean {
  return SITES.some((s) => siteDistance(s, x, z) < pad);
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

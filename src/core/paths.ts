// Paths and bridges (content/world/paths.json, copied into ./paths-data.ts by tools/world/paths.mjs, because core
// imports only its own modules; decisions/2026-12-16-visuals-paths.md), as pure functions: no three.js,
// no DOM, no randomness, so the server (tent spots), the world builder (no plants on a path) and the movement step
// (walking on a bridge deck) agree. Each path's waypoints are joined by the same Catmull-Rom curve the map painter
// uses (tools/map/paint.py), sampled into short segments and bucketed on a grid so "is this on a path?" is cheap.
import { PATHS_DATA } from './paths-data.ts';
import { heightAt, WATER_Y } from './terrain.ts';

type XZ = readonly [number, number];
/** One bridge: from bank a to bank b, `width` of deck, `rise` metres above the straight line at the middle. */
export interface Bridge {
  id: string;
  name: string;
  kind: 'stem' | 'planks' | 'root';
  a: XZ;
  b: XZ;
  width: number;
  rise: number;
}
export interface PathsData {
  width: number;
  glow: { spacing: number };
  paths: { id: string; name: string; points: XZ[] }[];
  bridges: Bridge[];
}

/** content/world/paths.json (via tools/world/paths.mjs; its schema is checked in tests/unit/paths.test.ts). */
export const PATHS = PATHS_DATA as unknown as PathsData;

/** a[i], for an index the code knows is in range (throws rather than going on with undefined). */
function at<E>(a: readonly E[], i: number): E {
  const e = a[i];
  if (e === undefined) throw new Error(`paths: index ${i} out of range (${a.length})`);
  return e;
}

/** Samples per waypoint gap: matches the layout sheet and the map painter. */
const PER = 12;

/** A path's waypoints joined by a Catmull-Rom curve (ends repeated), as points. */
export function curve(points: readonly (readonly [number, number])[]): [number, number][] {
  const p = [at(points, 0), ...points, at(points, points.length - 1)];
  const out: [number, number][] = [];
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [at(p, i - 1), at(p, i), at(p, i + 1), at(p, i + 2)];
    for (let k = 0; k < PER; k++) {
      const t = k / PER,
        t2 = t * t,
        t3 = t2 * t;
      const f = (j: 0 | 1): number =>
        0.5 *
        (2 * p1[j] +
          (-p0[j] + p2[j]) * t +
          (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 +
          (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  const last = at(p, p.length - 2);
  out.push([last[0], last[1]]);
  return out;
}

type Seg = [number, number, number, number];
/** pathDistance is exact up to this far from a path: the biggest stem's radius and half a path. */
const REACH = 8;
const CELL = 4;
const grid = new Map<string, Seg[]>();
const key = (cx: number, cz: number): string => `${cx},${cz}`;
for (const path of PATHS.paths) {
  const c = curve(path.points);
  for (let i = 0; i < c.length - 1; i++) {
    const [a, b] = [at(c, i), at(c, i + 1)];
    const s: Seg = [a[0], a[1], b[0], b[1]];
    const pad = REACH;
    for (let cx = Math.floor((Math.min(s[0], s[2]) - pad) / CELL); cx <= Math.floor((Math.max(s[0], s[2]) + pad) / CELL); cx++)
      for (let cz = Math.floor((Math.min(s[1], s[3]) - pad) / CELL); cz <= Math.floor((Math.max(s[1], s[3]) + pad) / CELL); cz++) {
        const k = key(cx, cz);
        const list = grid.get(k);
        if (list) list.push(s);
        else grid.set(k, [s]);
      }
  }
}

function segDist(x: number, z: number, s: Seg): number {
  const dx = s[2] - s[0],
    dz = s[3] - s[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2)) : 0;
  return Math.hypot(x - (s[0] + dx * t), z - (s[1] + dz * t));
}

/** How far (x, z) is from the middle of the nearest path (Infinity if none is within a few metres). */
export function pathDistance(x: number, z: number): number {
  const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return Infinity;
  let d = Infinity;
  for (const s of list) d = Math.min(d, segDist(x, z, s));
  return d;
}

/** Whether (x, z) is on a path (no plants, no camping), with `margin` metres added to each side. */
export const onPath = (x: number, z: number, margin = 0): boolean => pathDistance(x, z) <= PATHS.width / 2 + margin;

/** Thin solids by a trail aren't solid (decisions/2026-12-16-visuals-trail-fix.md): no wider than THIN_R, with no
 *  height band (so never a bridge rail), and an edge within TRAIL_MARGIN of a trail's edge. Shared by the world's
 *  colliders and anything that checks them. */
export const THIN_R = 0.12,
  TRAIL_MARGIN = 0.6;
export const thinBesideTrail = (x: number, z: number, r: number, banded = false): boolean =>
  !banded && r <= THIN_R && pathDistance(x, z) - r < PATHS.width / 2 + TRAIL_MARGIN;

/** A bridge's deck height at t (0 at a, 1 at b): a straight line between the banks plus an arch (or sag), never
 *  lower than a hand above the water. */
export function deckHeight(b: Bridge, t: number): number {
  const ha = heightAt(b.a[0], b.a[1]),
    hb = heightAt(b.b[0], b.b[1]);
  return Math.max(WATER_Y + 0.3, ha + (hb - ha) * t + b.rise * Math.sin(Math.PI * t));
}

/** Every bridge over (x, z), with its t (0 at a, 1 at b) and sideways offset. */
export function bridgesAt(x: number, z: number): { b: Bridge; t: number; side: number }[] {
  const out: { b: Bridge; t: number; side: number }[] = [];
  for (const b of PATHS.bridges) {
    const dx = b.b[0] - b.a[0],
      dz = b.b[1] - b.a[1];
    const len = Math.hypot(dx, dz);
    const t = ((x - b.a[0]) * dx + (z - b.a[1]) * dz) / (len * len);
    if (t < 0 || t > 1) continue;
    const side = ((x - b.a[0]) * -dz + (z - b.a[1]) * dx) / len;
    if (Math.abs(side) <= b.width / 2) out.push({ b, t, side });
  }
  return out;
}

/** How far below a deck your feet may be and still step up onto it. */
export const STEP = 0.45;

/** The highest deck at (x, z), or -Infinity: for NPCs, who walk at the top. */
export function deckTop(x: number, z: number): number {
  let h = -Infinity;
  for (const on of bridgesAt(x, z)) h = Math.max(h, deckHeight(on.b, on.t));
  return h;
}

/** The deck under your feet at (x, z): the highest one whose top is no more than a step above them, else -Infinity.
 *  Decks above that are ignored, so swimming or walking under a high bridge never snaps you up onto it, and with
 *  decks stacked (the canopy walk over B3) you land on the one you're on. */
export function deckAt(x: number, z: number, y: number): number {
  let h = -Infinity;
  for (const on of bridgesAt(x, z)) {
    const d = deckHeight(on.b, on.t);
    if (d <= y + STEP && d > h) h = d;
  }
  return h;
}

/** Where a solid of radius r standing at (x, z) goes so it leaves every path clear: straight away from the path, in
 * quarter metres, to the first spot `ok` allows. Unchanged if it was clear, or if nothing within 14 m is. */
export function besidePath(x: number, z: number, r: number, ok: (x: number, z: number) => boolean): [number, number] {
  const need = PATHS.width / 2 + r + 0.2;
  if (pathDistance(x, z) >= need) return [x, z];
  for (let out = 0.25; out <= 14; out += 0.25)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2,
        px = x + Math.cos(a) * out,
        pz = z + Math.sin(a) * out;
      if (pathDistance(px, pz) >= need && ok(px, pz)) return [px, pz];
    }
  return [x, z];
}

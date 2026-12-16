// Collision on the ground (architecture step 2): colliders as data and pure functions over them, shared by the game
// and the server (Workers). No three.js, no DOM, no randomness. pushOut is the game's own collision, same float
// order (the movement golden checks it). The world's colliders come from content/world/colliders.json, generated
// from the built world (tools/world/colliders.mjs); tests/e2e/layout.spec.mjs fails if the game and the file differ.
import { CORRIDOR, Z_MAX, clamp, riverX } from './terrain.ts';

/**
 * A height band (optional): the collider stops only bodies whose feet are from y0 to y1, so a bridge's rails keep you
 * on the deck but not out of the river beneath it. Without one, or for a body with no height, it stops everything.
 */
export interface Band {
  y0?: number;
  y1?: number;
}
export type Collider =
  | ({ kind: 'circle'; x: number; z: number; r: number } & Band)
  /** A box: centre, half-width (x) and half-depth (z) before turning by rotY. None in the world yet. */
  | ({ kind: 'box'; x: number; z: number; hw: number; hd: number; rotY: number } & Band);
export interface XZ {
  x: number;
  z: number;
}

/** Keep a point inside the world: within CORRIDOR of the river line and Z_MAX along it. */
export function keepInWorld(o: XZ): void {
  const c = riverX(o.z);
  o.x = clamp(o.x, c - CORRIDOR, c + CORRIDOR);
  o.z = clamp(o.z, -Z_MAX, Z_MAX);
}

/** Whether a body with its feet at y passes above or below the collider's band. */
export const outOfBand = (c: Band, y: number | undefined): boolean =>
  y !== undefined && ((c.y0 !== undefined && y < c.y0) || (c.y1 !== undefined && y > c.y1));

const inWorld = (x: number, z: number): boolean =>
  Math.abs(z) <= Z_MAX && Math.abs(x - riverX(z)) <= CORRIDOR;

/**
 * Where a body leaves a circle: straight out from the centre, or, exactly on the centre, toward the river (the
 * corridor's middle). If that point is outside the world (a big stem at the corridor's edge), the nearest way out
 * round the circle that is inside, so keeping in the world can't put you back in the stem.
 */
function outOfCircle(o: XZ, cx: number, cz: number, rr: number, dx: number, dz: number, d: number): void {
  const a = d > 1e-3 ? Math.atan2(dz, dx) : riverX(cz) >= cx ? 0 : Math.PI;
  for (let k = 0; k <= 12; k++) {
    for (const t of k ? [a + (k * Math.PI) / 12, a - (k * Math.PI) / 12] : [a]) {
      const x = cx + Math.cos(t) * rr,
        z = cz + Math.sin(t) * rr;
      if (k === 0 && d > 1e-3) {
        // the old arithmetic, exactly (the movement golden)
        const ex = cx + (dx / d) * rr,
          ez = cz + (dz / d) * rr;
        // kept as it was unless keeping in the world would put it back in this circle
        const back = { x: ex, z: ez };
        keepInWorld(back);
        if (inWorld(ex, ez) || Math.hypot(back.x - cx, back.z - cz) >= rr - 1e-6) {
          o.x = ex;
          o.z = ez;
          return;
        }
      } else if (inWorld(x, z)) {
        o.x = x;
        o.z = z;
        return;
      }
    }
  }
  o.x = cx + Math.cos(a) * rr;
  o.z = cz + Math.sin(a) * rr;
}

function pushOnce(o: XZ & { y?: number }, r: number, all: readonly Collider[]): void {
  for (const c of all) {
    if (outOfBand(c, o.y)) continue;
    if (c.kind === 'circle') {
      const dx = o.x - c.x,
        dz = o.z - c.z,
        rr = c.r + r,
        d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) outOfCircle(o, c.x, c.z, rr, dx, dz, Math.sqrt(d2));
    } else {
      // into the box's own frame, push out through the nearest side, and back
      const s = Math.sin(c.rotY),
        k = Math.cos(c.rotY);
      const wx = o.x - c.x,
        wz = o.z - c.z;
      const lx = wx * k - wz * s,
        lz = wx * s + wz * k;
      const px = c.hw + r - Math.abs(lx),
        pz = c.hd + r - Math.abs(lz);
      if (px > 0 && pz > 0) {
        let nx = lx,
          nz = lz;
        if (px < pz) nx = Math.sign(lx || 1) * (c.hw + r);
        else nz = Math.sign(lz || 1) * (c.hd + r);
        o.x = c.x + nx * k + nz * s;
        o.z = c.z - nx * s + nz * k;
      }
    }
  }
  keepInWorld(o);
}

/** Whether o (radius r) is still inside any collider it doesn't pass (a hair of overlap allowed). */
function stillInside(o: XZ & { y?: number }, r: number, all: readonly Collider[]): boolean {
  return all.some((c) => {
    if (outOfBand(c, o.y)) return false;
    if (c.kind === 'circle') return Math.hypot(o.x - c.x, o.z - c.z) < c.r + r - 1e-6;
    const s = Math.sin(c.rotY),
      k = Math.cos(c.rotY);
    const wx = o.x - c.x,
      wz = o.z - c.z;
    return Math.abs(wx * k - wz * s) < c.hw + r - 1e-6 && Math.abs(wx * s + wz * k) < c.hd + r - 1e-6;
  });
}

/**
 * Push o (a body of radius r) out of every collider it overlaps, then keep it in the world. Mutates o. A body that
 * gives its feet's height (`y`) passes colliders whose band it's outside. One pass, as the game always did; more (up
 * to 4) while a cluster of neighbours has pushed it back into one it already left, then the nearest place it fits.
 */
const PASSES = 4;
export function pushOut(o: XZ & { y?: number }, r: number, all: readonly Collider[]): void {
  pushOnce(o, r, all);
  for (let i = 1; i < PASSES && stillInside(o, r, all); i++) pushOnce(o, r, all);
  if (!stillInside(o, r, all)) return;
  // wedged between neighbours that keep trading it back: the nearest place it fits
  const p = nearestOpen(
    o.x,
    o.z,
    r,
    all.filter((c) => !outOfBand(c, o.y)),
  );
  if (p) {
    o.x = p.x;
    o.z = p.z;
  }
}

/** Where a body of radius r moving from `from` toward `to` ends up: at `to`, pushed out of colliders and kept in the
 *  world (what the game does each frame). */
export function slide(from: XZ, to: XZ, r: number, all: readonly Collider[]): XZ {
  void from;
  const o = { x: to.x, z: to.z };
  pushOut(o, r, all);
  return o;
}

/** How far a point is from a collider's edge (negative inside). */
function gap(c: Collider, x: number, z: number): number {
  if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) - c.r;
  const s = Math.sin(c.rotY),
    k = Math.cos(c.rotY);
  const lx = Math.abs((x - c.x) * k - (z - c.z) * s) - c.hw,
    lz = Math.abs((x - c.x) * s + (z - c.z) * k) - c.hd;
  return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) + Math.min(Math.max(lx, lz), 0);
}

/** Whether a body of radius r can't go straight from `from` to `to`: some collider lies across the way (checked
 *  every quarter radius along it), or `to` is outside the world. */
export function blocked(from: XZ, to: XZ, r: number, all: readonly Collider[]): boolean {
  const inWorld = { x: to.x, z: to.z };
  keepInWorld(inWorld);
  if (inWorld.x !== to.x || inWorld.z !== to.z) return true;
  const len = Math.hypot(to.x - from.x, to.z - from.z);
  const n = Math.max(1, Math.ceil(len / Math.max(r / 4, 0.05)));
  const near = collidersNear((from.x + to.x) / 2, (from.z + to.z) / 2, len / 2 + r, all);
  for (let i = 1; i <= n; i++) {
    const x = from.x + ((to.x - from.x) * i) / n,
      z = from.z + ((to.z - from.z) * i) / n;
    for (const c of near) if (gap(c, x, z) < r) return true;
  }
  return false;
}

/** The colliders whose edge comes within `radius` of (x, z). */
export function collidersNear(x: number, z: number, radius: number, all: readonly Collider[]): Collider[] {
  return all.filter((c) => gap(c, x, z) <= radius);
}

/** Whether a body of radius r fits at (x, z): no collider within r, inside the world. */
export function isOpen(x: number, z: number, r: number, all: readonly Collider[]): boolean {
  const o = { x, z };
  keepInWorld(o);
  return o.x === x && o.z === z && collidersNear(x, z, r, all).every((c) => gap(c, x, z) >= r);
}

/**
 * The nearest point to (x, z) where a body of radius r fits (searched outward in rings, 0.5 m apart, up to 12 m), or
 * null. `ok` adds a test of your own (for a tent: not in the water, not in a clearing).
 */
export function nearestOpen(
  x: number,
  z: number,
  r: number,
  all: readonly Collider[],
  ok: (x: number, z: number) => boolean = () => true,
): XZ | null {
  if (isOpen(x, z, r, all) && ok(x, z)) return { x, z };
  for (let ring = 0.5; ring <= 12; ring += 0.5) {
    const steps = Math.max(8, Math.ceil((2 * Math.PI * ring) / 0.5));
    let best: XZ | null = null;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * 2 * Math.PI,
        px = x + Math.cos(a) * ring,
        pz = z + Math.sin(a) * ring;
      if (isOpen(px, pz, r, all) && ok(px, pz)) {
        best = { x: px, z: pz };
        break;
      }
    }
    if (best) return best;
  }
  return null;
}

/** The game's colliders as [x, z, r] circles, or [x, z, r, y0, y1] with a height band (src/render/materials.ts). */
export const fromCircles = (
  list: readonly (readonly [number, number, number] | readonly [number, number, number, number, number])[],
): Collider[] =>
  list.map(([x, z, r, y0, y1]) => (y0 === undefined ? { kind: 'circle', x, z, r } : { kind: 'circle', x, z, r, y0, y1 }));

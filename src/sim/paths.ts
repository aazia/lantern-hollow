// NPC routes around the world's colliders (npcs.md §5.5; architecture step 2). Pure and deterministic: the server
// computes them once per NPC and sends them in the snapshot, so the game walks the very same path.
// Spots that sit inside a collider (a market stall, a lantern post) move to the nearest open ground; each leg between
// spots goes around trees and big mushrooms on a half-metre grid (A*), straightened where the way is clear.
import { blocked, isOpen, nearestOpen, type Collider, type XZ } from '../core/collide.ts';

/** An NPC's body radius for routing: a settler's (shared/colliders.ts), so they fit where players fit. */
export const NPC_RADIUS = 0.3;
const CELL = 0.5;
const MARGIN = 30;

export interface Routes {
  /** The spots, each on open ground. */
  spots: XZ[];
  /** legs[i]: the waypoints between spots[i] and spots[i + 1] (wrapping), excluding both ends. */
  legs: XZ[][];
}

const round = (p: XZ): XZ => ({ x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 });

/**
 * Legs already planned, with what each search asked of the world: the cells it tested and the straight lines it
 * checked. A collider that comes or goes can change a leg only if it reaches one of those (within its own size plus
 * the NPC's radius); every other leg is kept as it is. Keep one per NPC (newLegCache) and pass it to every
 * planRoutes; it holds only the current legs. Routes planned with it are exactly those planned without it
 * (tests/unit/paths-cache.test.ts).
 */
export interface LegCache {
  legs: Map<string, Leg>;
  /** The colliders of the last plan, by their JSON, with counts. */
  last: Map<string, number> | null;
}
export const newLegCache = (): LegCache => ({ legs: new Map(), last: null });

interface Leg {
  path: XZ[];
  /** Every point the search tested for room, and every line it checked, as x,z (lines: x1,z1,x2,z2). */
  cells: Float64Array;
  lines: Float64Array;
  /** Their bounds, for a quick miss. */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export function planRoutes(
  spots: readonly XZ[],
  colliders: readonly Collider[],
  r = NPC_RADIUS,
  cache?: LegCache,
): Routes {
  const open = spots.map((s) => round(nearestOpen(s.x, s.z, r, colliders) ?? s));
  if (cache) forgetTouched(cache, colliders, r);
  const used = new Map<string, Leg>();
  const legs = open.map((a, i) => {
    const b = open[(i + 1) % open.length] as XZ;
    if (!blocked(a, b, r, colliders)) return [];
    const box = legBox(a, b);
    const near = nearBox(box, colliders);
    if (!cache) return leg(a, b, box, near, r).path;
    const key = `${a.x},${a.z}|${b.x},${b.z}|${r}`;
    const got = used.get(key) ?? cache.legs.get(key) ?? leg(a, b, box, near, r);
    used.set(key, got);
    return got.path.map((p) => ({ x: p.x, z: p.z }));
  });
  if (cache) cache.legs = used;
  return { spots: open, legs };
}

/** Drop the cached legs that a collider added or removed since the last plan could have changed. */
function forgetTouched(cache: LegCache, colliders: readonly Collider[], r: number): void {
  const now = new Map<string, number>();
  const byKey = new Map<string, Collider>();
  for (const c of colliders) {
    const k = JSON.stringify(c);
    now.set(k, (now.get(k) ?? 0) + 1);
    byKey.set(k, c);
  }
  const last = cache.last;
  cache.last = now;
  if (!last) return cache.legs.clear();
  const changed: Collider[] = [];
  for (const [k, n] of now) if ((last.get(k) ?? 0) !== n) changed.push(byKey.get(k) as Collider);
  for (const [k, n] of last) if (!now.has(k) && n > 0) changed.push(JSON.parse(k) as Collider);
  if (!changed.length) return;
  for (const [key, l] of cache.legs) if (changed.some((c) => reaches(c, l, r))) cache.legs.delete(key);
}

/** Could this collider change an answer the leg's search got? (Its bounding circle within r of a tested point or line.) */
function reaches(c: Collider, l: Leg, r: number): boolean {
  const reach = (c.kind === 'circle' ? c.r : Math.hypot(c.hw, c.hd)) + r + 1e-6;
  if (c.x < l.x0 - reach || c.x > l.x1 + reach || c.z < l.z0 - reach || c.z > l.z1 + reach) return false;
  const reach2 = reach * reach;
  for (let i = 0; i < l.cells.length; i += 2) {
    const dx = (l.cells[i] as number) - c.x,
      dz = (l.cells[i + 1] as number) - c.z;
    if (dx * dx + dz * dz < reach2) return true;
  }
  for (let i = 0; i < l.lines.length; i += 4) {
    const ax = l.lines[i] as number,
      az = l.lines[i + 1] as number,
      bx = l.lines[i + 2] as number,
      bz = l.lines[i + 3] as number;
    const vx = bx - ax,
      vz = bz - az;
    const len2 = vx * vx + vz * vz;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - ax) * vx + (c.z - az) * vz) / len2)) : 0;
    const dx = ax + vx * t - c.x,
      dz = az + vz * t - c.z;
    if (dx * dx + dz * dz < reach2) return true;
  }
  return false;
}

interface Box {
  x0: number;
  z0: number;
  w: number;
  h: number;
}

/** The grid a leg is searched on: both ends and MARGIN round them. */
function legBox(a: XZ, b: XZ): Box {
  const x0 = Math.floor(Math.min(a.x, b.x) - MARGIN),
    z0 = Math.floor(Math.min(a.z, b.z) - MARGIN);
  const w = Math.ceil((Math.max(a.x, b.x) + MARGIN - x0) / CELL) + 1,
    h = Math.ceil((Math.max(a.z, b.z) + MARGIN - z0) / CELL) + 1;
  return { x0, z0, w, h };
}

/** The colliders a leg's search sees: centred within 15 m of its grid. */
function nearBox({ x0, z0, w, h }: Box, colliders: readonly Collider[]): Collider[] {
  return colliders.filter((c) => {
    const cx = c.x,
      cz = c.z;
    return cx > x0 - 15 && cx < x0 + w * CELL + 15 && cz > z0 - 15 && cz < z0 + h * CELL + 15;
  });
}

/** Waypoints from a to b (both ends excluded), or [] when no way is found (the NPC then walks straight). */
function leg(a: XZ, b: XZ, { x0, z0, w, h }: Box, near: readonly Collider[], r: number): Leg {
  // What the search asks of the world, kept so a later change can tell whether it could matter (LegCache).
  const lines: number[] = [];
  const clear = (p: XZ, q: XZ): boolean => {
    lines.push(p.x, p.z, q.x, q.z);
    return !blocked(p, q, r, near);
  };
  const at = (i: number): XZ => ({ x: x0 + (i % w) * CELL, z: z0 + Math.floor(i / w) * CELL });
  const idx = (p: XZ) => Math.round((p.z - z0) / CELL) * w + Math.round((p.x - x0) / CELL);
  // Worked out only for the cells the search touches (0 unknown, 1 free, 2 blocked).
  const known = new Uint8Array(w * h);
  const isFree = (i: number): boolean => {
    if (!known[i]) {
      const p = at(i);
      known[i] = isOpen(p.x, p.z, r, near) ? 1 : 2;
    }
    return known[i] === 1;
  };
  /** The leg, with every cell the search tested and every line it checked (LegCache). */
  const finish = (path: XZ[]): Leg => {
    const pts: number[] = [];
    for (let i = 0; i < known.length; i++)
      if (known[i]) {
        const p = at(i);
        pts.push(p.x, p.z);
      }
    let lx0 = Infinity,
      lz0 = Infinity,
      lx1 = -Infinity,
      lz1 = -Infinity;
    for (const arr of [pts, lines])
      for (let i = 0; i < arr.length; i += 2) {
        const x = arr[i] as number,
          z = arr[i + 1] as number;
        if (x < lx0) lx0 = x;
        if (x > lx1) lx1 = x;
        if (z < lz0) lz0 = z;
        if (z > lz1) lz1 = z;
      }
    return {
      path,
      cells: Float64Array.from(pts),
      lines: Float64Array.from(lines),
      x0: lx0,
      z0: lz0,
      x1: lx1,
      z1: lz1,
    };
  };
  // Start from every free cell within 3 m of a in clear sight of it, and finish at any free cell in clear sight of b: a spot
  // squeezed against a post may have no free cell of its own on a half-metre grid.
  const around = (p: XZ): number[] => {
    const out: number[] = [];
    const c = idx(p);
    const cx = c % w,
      cz = Math.floor(c / w);
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const nx = cx + dx,
          nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const n = nz * w + nx;
        if (isFree(n) && clear(p, at(n))) out.push(n);
      }
    return out;
  };
  const starts = around(a);
  const goals = new Set(around(b));
  if (!starts.length || !goals.size) return finish([]);
  const g = new Float64Array(w * h).fill(Infinity);
  const from = new Int32Array(w * h).fill(-1);
  const done = new Uint8Array(w * h);
  const hgoal = (i: number) => Math.hypot(at(i).x - b.x, at(i).z - b.z);
  const queue = new Heap();
  for (const s0 of starts) {
    g[s0] = Math.hypot(at(s0).x - a.x, at(s0).z - a.z);
    queue.push((g[s0] as number) + hgoal(s0), s0);
  }
  let end = -1;
  const steps = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const;
  while (queue.size) {
    const cur = queue.pop();
    if (done[cur]) continue;
    done[cur] = 1;
    if (goals.has(cur)) {
      end = cur;
      break;
    }
    const cx = cur % w,
      cz = Math.floor(cur / w);
    for (const [dx, dz] of steps) {
      const nx = cx + dx,
        nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const n = nz * w + nx;
      if (done[n] || !isFree(n)) continue;
      if (dx && dz && (!isFree(cz * w + nx) || !isFree(nz * w + cx))) continue; // no corner cutting
      const cost = (g[cur] as number) + (dx && dz ? Math.SQRT2 : 1) * CELL;
      if (cost < (g[n] as number)) {
        g[n] = cost;
        from[n] = cur;
        queue.push(cost + hgoal(n), n);
      }
    }
  }
  if (end === -1) return finish([]);
  const cells: XZ[] = [];
  for (let i = end; i !== -1; i = from[i] as number) cells.unshift(at(i));
  // Straighten: from each point, jump to the farthest later point still in clear sight.
  const pts = [a, ...cells, b];
  const out: XZ[] = [];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !clear(pts[i] as XZ, pts[j] as XZ)) j--;
    if (j < pts.length - 1) out.push(round(pts[j] as XZ));
    i = j;
  }
  return finish(out);
}

/** A binary min-heap of (priority, cell); ties go to the lower cell, so the search is deterministic. */
class Heap {
  private p: number[] = [];
  private v: number[] = [];
  get size(): number {
    return this.v.length;
  }
  private less(i: number, j: number): boolean {
    const a = this.p[i] as number,
      b = this.p[j] as number;
    return a < b || (a === b && (this.v[i] as number) < (this.v[j] as number));
  }
  private swap(i: number, j: number): void {
    [this.p[i], this.p[j]] = [this.p[j] as number, this.p[i] as number];
    [this.v[i], this.v[j]] = [this.v[j] as number, this.v[i] as number];
  }
  push(pri: number, cell: number): void {
    this.p.push(pri);
    this.v.push(cell);
    for (let i = this.v.length - 1; i > 0;) {
      const up = (i - 1) >> 1;
      if (!this.less(i, up)) break;
      this.swap(i, up);
      i = up;
    }
  }
  pop(): number {
    const top = this.v[0] as number;
    const lastP = this.p.pop() as number,
      lastV = this.v.pop() as number;
    if (this.v.length) {
      this.p[0] = lastP;
      this.v[0] = lastV;
      for (let i = 0; ;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < this.v.length && this.less(l, m)) m = l;
        if (r < this.v.length && this.less(r, m)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }
}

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

export function planRoutes(spots: readonly XZ[], colliders: readonly Collider[], r = NPC_RADIUS): Routes {
  const open = spots.map((s) => round(nearestOpen(s.x, s.z, r, colliders) ?? s));
  const legs = open.map((a, i) => {
    const b = open[(i + 1) % open.length] as XZ;
    return blocked(a, b, r, colliders) ? leg(a, b, colliders, r) : [];
  });
  return { spots: open, legs };
}

/** Waypoints from a to b (both ends excluded), or [] when no way is found (the NPC then walks straight). */
function leg(a: XZ, b: XZ, colliders: readonly Collider[], r: number): XZ[] {
  const x0 = Math.floor(Math.min(a.x, b.x) - MARGIN),
    z0 = Math.floor(Math.min(a.z, b.z) - MARGIN);
  const w = Math.ceil((Math.max(a.x, b.x) + MARGIN - x0) / CELL) + 1,
    h = Math.ceil((Math.max(a.z, b.z) + MARGIN - z0) / CELL) + 1;
  const at = (i: number): XZ => ({ x: x0 + (i % w) * CELL, z: z0 + Math.floor(i / w) * CELL });
  const idx = (p: XZ) => Math.round((p.z - z0) / CELL) * w + Math.round((p.x - x0) / CELL);
  const near = colliders.filter((c) => {
    const cx = c.x,
      cz = c.z;
    return cx > x0 - 15 && cx < x0 + w * CELL + 15 && cz > z0 - 15 && cz < z0 + h * CELL + 15;
  });
  // Worked out only for the cells the search touches (0 unknown, 1 free, 2 blocked).
  const known = new Uint8Array(w * h);
  const isFree = (i: number): boolean => {
    if (!known[i]) {
      const p = at(i);
      known[i] = isOpen(p.x, p.z, r, near) ? 1 : 2;
    }
    return known[i] === 1;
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
        if (isFree(n) && !blocked(p, at(n), r, near)) out.push(n);
      }
    return out;
  };
  const starts = around(a);
  const goals = new Set(around(b));
  if (!starts.length || !goals.size) return [];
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
  if (end === -1) return [];
  const cells: XZ[] = [];
  for (let i = end; i !== -1; i = from[i] as number) cells.unshift(at(i));
  // Straighten: from each point, jump to the farthest later point still in clear sight.
  const pts = [a, ...cells, b];
  const out: XZ[] = [];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && blocked(pts[i] as XZ, pts[j] as XZ, r, near)) j--;
    if (j < pts.length - 1) out.push(round(pts[j] as XZ));
    i = j;
  }
  return out;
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

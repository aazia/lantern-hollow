// Where an NPC is on its routine (npcs.md §5.5, code-driven, no AI): it walks between the spots in its cast file,
// pausing at each. A formula of time, so ticks can catch up after gaps (§20.5). Pure.
import type { Pose } from './movement.ts';

export interface Spot {
  x: number;
  z: number;
}

const LEG_MS = 90_000; // walk one leg in 60 s, then pause 30 s at the spot
const WALK_MS = 60_000;

/**
 * Where the NPC is at `ms`. With `legs` (src/sim/paths.ts, sent by the server), each walk follows its waypoints around
 * trees, at the same pace and easing; without them it walks straight.
 */
export function routinePose(spots: readonly Spot[], ms: number, legs?: readonly (readonly Spot[])[]): Pose {
  const n = spots.length;
  if (n === 0) return { x: 0, y: 0, z: 0, rotY: 0 };
  const leg = Math.floor(ms / LEG_MS);
  const t = Math.min(1, (ms % LEG_MS) / WALK_MS);
  const i = ((leg % n) + n) % n;
  const a = spots[i] as Spot;
  const b = spots[(((leg + 1) % n) + n) % n] as Spot;
  if (a === b) return { x: a.x, y: 0, z: a.z, rotY: 0 };
  const e = t * t * (3 - 2 * t);
  const pts = [a, ...(legs?.[i] ?? []), b];
  const lens = pts.slice(1).map((p, k) => Math.hypot(p.x - (pts[k] as Spot).x, p.z - (pts[k] as Spot).z));
  let left = e * lens.reduce((s, l) => s + l, 0);
  for (let k = 0; k < lens.length; k++) {
    const l = lens[k] as number,
      p = pts[k] as Spot,
      q = pts[k + 1] as Spot;
    if (left <= l || k === lens.length - 1) {
      const f = l > 0 ? Math.min(1, left / l) : 1;
      return {
        x: p.x + (q.x - p.x) * f,
        y: 0,
        z: p.z + (q.z - p.z) * f,
        rotY: Math.atan2(q.x - p.x, q.z - p.z),
      };
    }
    left -= l;
  }
  return { x: b.x, y: 0, z: b.z, rotY: 0 };
}

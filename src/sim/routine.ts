// Where an NPC is on its routine (npcs.md §5.5, code-driven, no AI): it walks between the spots in its cast file,
// pausing at each. A formula of time, so ticks can catch up after gaps (§20.5). Pure.
import type { Pose } from './movement.ts';

export interface Spot {
  x: number;
  z: number;
}

const LEG_MS = 90_000; // walk one leg in 60 s, then pause 30 s at the spot
const WALK_MS = 60_000;

export function routinePose(spots: readonly Spot[], ms: number): Pose {
  const n = spots.length;
  if (n === 0) return { x: 0, y: 0, z: 0, rotY: 0 };
  const leg = Math.floor(ms / LEG_MS);
  const t = Math.min(1, (ms % LEG_MS) / WALK_MS);
  const a = spots[((leg % n) + n) % n] as Spot;
  const b = spots[(((leg + 1) % n) + n) % n] as Spot;
  if (a === b) return { x: a.x, y: 0, z: a.z, rotY: 0 };
  const e = t * t * (3 - 2 * t);
  return { x: a.x + (b.x - a.x) * e, y: 0, z: a.z + (b.z - a.z) * e, rotY: Math.atan2(b.x - a.x, b.z - a.z) };
}

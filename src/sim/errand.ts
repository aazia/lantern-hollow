// An NPC errand (chess, docs/design/chess.md; backend1 owns the game): the NPC leaves its routine, walks around
// trees to a seat, sits there facing something (a board) until released, then walks back to where its routine paused.
// Pure and timestamp-based: where it is follows from when it set out, so ticks and restarts catch up (§20.5).
// Facing is the NPC convention (routinePose): rotY = atan2(dx, dz) toward what it faces.
import type { Pose } from './movement.ts';
import { planRoutes } from './paths.ts';
import type { Collider, XZ } from '../core/collide.ts';

export interface Errand {
  npcId: string;
  /** Out to the seat, or home to where the routine paused. */
  leg: 'out' | 'home';
  /** The walk, both ends included, around colliders (src/sim/paths.ts). */
  path: XZ[];
  startedAt: number;
  arriveAt: number;
  speedMps: number;
  /** Where it sits, and what it faces while sitting (out only; on the way home, where it set out from). */
  seat: XZ;
  face: XZ;
  /** Its route was walking when the errand began: resume it at home. */
  pausedRoute: boolean;
}

export type ErrandState = 'walking' | 'seated' | 'home';

const len = (path: readonly XZ[]) =>
  path.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - (path[i] as XZ).x, p.z - (path[i] as XZ).z), 0);

/** A walk from `from` to `to` around the colliders: both ends included. */
export function planPath(from: XZ, to: XZ, colliders: readonly Collider[]): XZ[] {
  if (Math.hypot(to.x - from.x, to.z - from.z) < 0.01) return [from, to];
  const r = planRoutes([from, to], colliders);
  return [from, ...(r.legs[0] ?? []), to];
}

export function walkMs(path: readonly XZ[], speedMps: number): number {
  return Math.round((len(path) / speedMps) * 1000);
}

/** Set out now. */
export function setOut(
  e: Omit<Errand, 'path' | 'startedAt' | 'arriveAt'>,
  from: XZ,
  to: XZ,
  colliders: readonly Collider[],
  now: number,
): Errand {
  const path = planPath(from, to, colliders);
  return { ...e, path, startedAt: now, arriveAt: now + walkMs(path, e.speedMps) };
}

export function errandState(e: Errand, now: number): ErrandState {
  if (e.leg === 'home') return 'home';
  return now >= e.arriveAt ? 'seated' : 'walking';
}

const faceTo = (from: XZ, to: XZ) => Math.atan2(to.x - from.x, to.z - from.z);

/** The errand as NpcState carries it (shared/messages.ts): what clients get. */
export interface WireErrand {
  path: XZ[];
  startedAt: number;
  speedMps: number;
  /** Walking out: where it sits and its rotY there. Absent on the walk home. */
  seat?: { x: number; z: number; rotY: number };
}

/** What NpcState says about this errand (the server sends it; clients walk it with wireErrandPose). */
export function wireErrand(e: Errand): WireErrand {
  return {
    path: e.path.map((p) => ({ x: p.x, z: p.z })),
    startedAt: e.startedAt,
    speedMps: e.speedMps,
    ...(e.leg === 'out' && { seat: { x: e.seat.x, z: e.seat.z, rotY: faceTo(e.seat, e.face) } }),
  };
}

/**
 * Where the NPC is on an errand: along the path at its pace from `startedAt`, then sitting at `seat` (walking out),
 * or standing at the path's end (walking home). The one walker, for the server and clients alike.
 */
export function wireErrandPose(w: WireErrand, now: number): Pose {
  const pts = w.path;
  const last = pts[pts.length - 1] as XZ;
  if (now >= w.startedAt + walkMs(pts, w.speedMps)) {
    if (w.seat) return { x: w.seat.x, y: 0, z: w.seat.z, rotY: w.seat.rotY };
    const prev = (pts[pts.length - 2] ?? last) as XZ;
    return { x: last.x, y: 0, z: last.z, rotY: faceTo(prev, last) };
  }
  let left = (Math.max(0, now - w.startedAt) / 1000) * w.speedMps;
  for (let k = 0; k < pts.length - 1; k++) {
    const p = pts[k] as XZ,
      q = pts[k + 1] as XZ;
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    if (left <= l || k === pts.length - 2) {
      const f = l > 0 ? Math.min(1, left / l) : 1;
      return { x: p.x + (q.x - p.x) * f, y: 0, z: p.z + (q.z - p.z) * f, rotY: faceTo(p, q) };
    }
    left -= l;
  }
  return { x: last.x, y: 0, z: last.z, rotY: 0 };
}

/** Where the NPC is (the server's errand): the same walker as clients use. */
export function errandPose(e: Errand, now: number): Pose {
  return wireErrandPose(wireErrand(e), now);
}

/** How long a walk from `from` to `to` would take, for matching (before setting out). */
export function etaMs(from: XZ, to: XZ, colliders: readonly Collider[], speedMps: number): number {
  return walkMs(planPath(from, to, colliders), speedMps);
}

// An NPC errand: the NPC leaves its routine, walks around trees to a point, stays there until released, then walks
// back to where its routine paused. Three kinds: 'meet' (two NPCs walk to each other and talk), 'seat' (chess, docs/design/chess.md; backend1 owns the game: it sits
// facing a board) and 'visit' (survival.md §16.7 step 6: Hank walks to a new settler with the knife and stands with
// them; server/core/town-core.ts follows the player and gives up in time).
// Pure and timestamp-based: where it is follows from when it set out, so ticks and restarts catch up (§20.5).
// Facing is the NPC convention (routinePose): rotY = atan2(dx, dz) toward what it faces.
import type { Pose } from './movement.ts';
import { planRoutes } from './paths.ts';
import type { Collider, XZ } from '../core/collide.ts';

export interface Errand {
  npcId: string;
  /** Sit at a seat (chess), or walk over to a player and stand with them (a visit). */
  kind: 'seat' | 'visit' | 'meet' | 'follow' | 'lead';
  /** A lead: where it's taking them (src/sim/in-game.ts). */
  place?: string;
  /** A meeting: the other NPC walking to it, and when their talk began. */
  with?: string;
  talkedAt?: number;
  /** A visit: the player it's going to, and when the visit began (re-planned walks keep it). */
  playerId?: string;
  since?: number;
  /** Out to the seat, or home to where the routine paused. */
  leg: 'out' | 'home';
  /** The walk, both ends included, around colliders (src/sim/paths.ts). */
  path: XZ[];
  startedAt: number;
  arriveAt: number;
  speedMps: number;
  /** Where it sits or stands, and what it faces there (out only; on the way home, where it set out from). */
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
  /** A path already planned for this walk (a newcomer's, src/sim/arrival-paths.ts): used as it is. */
  planned?: readonly XZ[],
): Errand {
  const path = planned ? [...planned] : planPath(from, to, colliders);
  return { ...e, path, startedAt: now, arriveAt: now + walkMs(path, e.speedMps) };
}

/** 'seated' is "arrived": sitting at a seat, or standing with the player on a visit. */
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
  /** Walking out to a seat: where it sits and its rotY there. Absent on a visit (it stands at the path's end, facing
   *  along its last step, toward the player) and on the walk home. */
  seat?: { x: number; z: number; rotY: number };
}

/** What NpcState says about this errand (the server sends it; clients walk it with wireErrandPose). */
export function wireErrand(e: Errand): WireErrand {
  return {
    path: e.path.map((p) => ({ x: p.x, z: p.z })),
    startedAt: e.startedAt,
    speedMps: e.speedMps,
    ...(e.leg === 'out' &&
      e.kind === 'seat' && { seat: { x: e.seat.x, z: e.seat.z, rotY: faceTo(e.seat, e.face) } }),
  };
}

/**
 * Where the NPC is on an errand: along the path at its pace from `startedAt`, then sitting at `seat` (walking out to
 * one), or standing at the path's end (a visit, or walking home). The one walker, for the server and clients alike.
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

/**
 * Where an NPC on a visit stands: `offM` short of the player, on the side it comes from (so its last step faces them).
 */
export function standPoint(npc: XZ, player: XZ, offM: number): XZ {
  const dx = npc.x - player.x,
    dz = npc.z - player.z;
  const d = Math.hypot(dx, dz);
  if (d <= offM) return { x: npc.x, z: npc.z };
  return { x: player.x + (dx / d) * offM, z: player.z + (dz / d) * offM };
}

/** What an NPC on a visit does this tick (server/core/town-core.ts acts on it). */
export type VisitStep = 'greet' | 'replan' | 'give_up' | 'wait';

export interface VisitNow {
  /** At the end of its walk. */
  arrived: boolean;
  /** Re-planned at least once: it's following someone who moved. */
  chasing: boolean;
  /** Since the visit began, and since the walk under way began. */
  visitMs: number;
  walkMs: number;
  /** Player to where it stands now, and player to where the player was when this walk was planned. */
  gapM: number;
  movedM: number;
  /** Re-plans so far in this visit. */
  replans: number;
}

export interface VisitRules {
  greetM: number;
  retargetM: number;
  retargetEveryMs: number;
  maxReplans: number;
  giveUpMs: number;
}

/**
 * The visit's rules, in order: the first walk always finishes (a long walk or a coarse tick is not "can't reach
 * them"); chasing past `giveUpMs` gives up; arrived and close enough greets; the player moved on (or arrived and
 * they're not close) re-plans, at most every `retargetEveryMs` and `maxReplans` times, then gives up.
 */
export function visitStep(v: VisitNow, k: VisitRules): VisitStep {
  if (v.chasing && !v.arrived && v.visitMs > k.giveUpMs) return 'give_up';
  if (v.arrived && v.gapM <= k.greetM) return 'greet';
  const moved = v.movedM > k.retargetM || v.arrived;
  if (!moved || v.walkMs < k.retargetEveryMs) return 'wait';
  return v.replans >= k.maxReplans ? 'give_up' : 'replan';
}

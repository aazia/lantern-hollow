// How an NPC holds and ends a conversation (npcs.md §5.5g). Pure: times and state in, decisions out.
import type { DayPhase } from './clock.ts';
import type { Pose } from './movement.ts';

export const CONVERSATION = {
  /** Nothing said for this long: the NPC makes an excuse or says goodbye. [Azia: 20 s] */
  lullMs: 20_000,
  /** When busy, the NPC wraps up after this many things the player has said (Azia confirmed, 2026-12-15). */
  busyExchanges: 2,
  /** When busy, give the player this long to read the last reply before the NPC excuses itself. */
  busyReadMs: 4_000,
  /** Walk further than this and the conversation is over; the NPC just gets back to work. */
  walkAwayM: 6,
} as const;

/** Where the NPC is on its route: route time stops while it's talking, so it stays put and resumes. */
export interface RouteClock {
  offsetMs: number;
  pausedAt: number | null;
}

export const routeTime = (now: number, r: RouteClock): number => (r.pausedAt ?? now) - r.offsetMs;

export const resumed = (now: number, r: RouteClock): RouteClock =>
  r.pausedAt === null ? r : { offsetMs: r.offsetMs + (now - r.pausedAt), pausedAt: null };

/** Turn to face whoever it's talking with. */
export const facing = (from: Pose, to: { x: number; z: number }): number =>
  Math.atan2(to.x - from.x, to.z - from.z);

export interface WrapUpCheck {
  now: number;
  lastActivity: number;
  exchanges: number;
  busy: boolean;
  turnInFlight: boolean;
}

export type WrapUp = 'lull' | 'busy' | null;

export function shouldWrapUp(c: WrapUpCheck): WrapUp {
  if (c.turnInFlight) return null;
  const quiet = c.now - c.lastActivity;
  if (c.busy && c.exchanges >= CONVERSATION.busyExchanges && quiet >= CONVERSATION.busyReadMs) return 'busy';
  if (quiet >= CONVERSATION.lullMs) return 'lull';
  return null;
}

/** What the NPC is busy with at this time of day, if anything. */
export type BusyWith = Partial<Record<DayPhase, string>>;

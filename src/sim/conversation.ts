// How an NPC holds and ends a conversation (npcs.md §5.5g). Pure: times and state in, decisions out.
import type { DayPhase } from './clock.ts';
import type { Pose } from './movement.ts';

export const CONVERSATION = {
  /**
   * The NPC never closes a conversation while the player is there (Azia's playtest, 2026-12-16): it goes on until
   * the player walks away or closes the dialogue. Only this much real silence (nothing said, no typing) ends it,
   * with a kind "let's pick this up later". [DEFAULT, Azia to confirm: 3 minutes]
   */
  idleMs: 180_000,
  /** Walk further than this and the conversation is over; the NPC just gets back to what it was doing. */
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
  /** The last thing said, or the last "typing" signal from the player. */
  lastActivity: number;
  turnInFlight: boolean;
}

/** Only real silence ends a conversation from the NPC's side. Being busy, or the day's plan moving on, never does:
 *  the routine waits until the conversation is over (its route clock is paused while it talks). */
export type WrapUp = 'idle' | null;

export function shouldWrapUp(c: WrapUpCheck): WrapUp {
  if (c.turnInFlight) return null;
  return c.now - c.lastActivity >= CONVERSATION.idleMs ? 'idle' : null;
}

/** What the NPC is busy with at this time of day, if anything. */
export type BusyWith = Partial<Record<DayPhase, string>>;

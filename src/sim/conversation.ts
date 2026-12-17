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
  /** After this much silence the NPC tries to get the settler talking again (Azia, 2026-12-16): a line from its cast
   *  `nudges.first`, then after as long once more one from `nudges.second`; at most `maxNudges` a talk. They don't
   *  reset the idle clock. */
  nudgeAfterMs: 75_000,
  maxNudges: 2,
  /** Walk further than this and the conversation is over; the NPC just gets back to what it was doing. */
  walkAwayM: 6,
  /** Group talk (multiplayer.md §12): at most this many settlers talk with one NPC together. [DEFAULT, Azia to
   *  confirm: 4] */
  groupMax: 4,
  /** Someone typing to a free NPC (their first line) holds it in place, facing them, until this long after the last
   *  keystroke or until the line arrives; nobody claims it meanwhile, so others may still join (PM, 2026-12-17). */
  typingHoldMs: 20_000,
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

export interface NudgeCheck {
  now: number;
  lastActivity: number;
  turnInFlight: boolean;
  /** Nudges said in this talk so far, and when the last one was. */
  nudges: number;
  lastNudgeAt: number;
  /** Things that rule a nudge out: a care turn last (§16.10), the bedside scene, a deal card open. */
  quiet: boolean;
}

/** Time to nudge: silence since the last thing said (or the last nudge), before the idle goodbye, within the cap. */
export function shouldNudge(c: NudgeCheck): boolean {
  if (c.turnInFlight || c.quiet || c.nudges >= CONVERSATION.maxNudges) return false;
  if (c.now - c.lastActivity >= CONVERSATION.idleMs) return false; // the goodbye's turn
  return c.now - Math.max(c.lastActivity, c.lastNudgeAt) >= CONVERSATION.nudgeAfterMs;
}

/** Which line for the next nudge: the first nudge of a talk from `first`, the second from `second`, picked by `roll`
 *  (0–1). Null past the second, or when that beat has no lines. */
export function nudgeLine(
  bank: { first: readonly string[]; second: readonly string[] },
  nudgesSoFar: number,
  roll: number,
): string | null {
  const beat = nudgesSoFar === 0 ? bank.first : nudgesSoFar === 1 ? bank.second : [];
  if (!beat.length) return null;
  return beat[Math.min(beat.length - 1, Math.floor(roll * beat.length))] ?? null;
}

/** What the NPC is busy with at this time of day, if anything. */
export type BusyWith = Partial<Record<DayPhase, string>>;

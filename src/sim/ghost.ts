// The ghost state (survival.md §16.6): dying while you play makes you a ghost where you fell, not dead. Your tent,
// bag and friendships are kept; you can move, look and chat with players, but not hold or use anything or be heard
// by NPCs. Practising embodiment (backend2's src/sim/skills/embodiment.ts) brings you back, weak and hungry, with
// some skill lost. Not back within the window, or dying again soon after coming back: final death. Pure; the server
// keeps the ghost (server/core/ghosts.ts).

export const GHOST = {
  /** How long a ghost has to re-embody (§16.6: 5 real days). */
  windowMs: 5 * 86_400_000,
  /**
   * Whether the window runs while the ghost is offline (`runs`: real days, as §16.6 reads) or only while they play
   * (`paused`: someone who dies, then goes on holiday). [DEFAULT runs, Azia to confirm]
   */
  clockWhileAway: 'runs' as 'runs' | 'paused',
  /** Hunger on return: weak and hungry, above the starving band so the starve timer doesn't start at once. [DEFAULT] */
  returnHunger: 15,
  /** Each skill drops by this share on return (§16.6: −20%). [Azia to confirm] */
  skillLoss: 0.2,
  /** Weak after returning, as after the bedside scene (src/sim/bedside.ts). */
  weakAfterReturn: true,
} as const;

export type DeathCause = 'starved' | 'poisoned';

export interface GhostClock {
  diedAt: number;
  /** Online time already spent as a ghost before the current session (for `paused`). */
  spentMs: number;
  /** When the current session began, if online now. */
  onlineSince: number | null;
}

/** Time used of the window by `now`. */
export function ghostTimeUsed(c: GhostClock, now: number, mode = GHOST.clockWhileAway): number {
  if (mode === 'runs') return Math.max(0, now - c.diedAt);
  return c.spentMs + (c.onlineSince !== null ? Math.max(0, now - c.onlineSince) : 0);
}

/** Time left to re-embody (0 when it has run out). */
export function ghostTimeLeft(c: GhostClock, now: number, mode = GHOST.clockWhileAway): number {
  return Math.max(0, GHOST.windowMs - ghostTimeUsed(c, now, mode));
}

/** On the last day: the words show `lastDay` (content/cast/near-death/words.json). */
export const onLastDay = (c: GhostClock, now: number, mode = GHOST.clockWhileAway): boolean =>
  ghostTimeLeft(c, now, mode) <= 86_400_000;

/** What a ghost can't do, in the refusal's words. Talking to NPCs is refused separately (they can't hear you). */
export const GHOST_REFUSAL = 'your hand passes through it';

/**
 * Three lives (Azia, 2026-12-16): each death nobody saves you from costs one; losing the last is final death. Lives
 * never come back; a new person after final death starts with all three. (This replaced "dying again within 7 days
 * of coming back is final".)
 */
export const LIVES = 3;

/** Dying with `livesLeft`: what's left after, and whether this was the last. */
export function loseLife(livesLeft: number): { livesLeft: number; final: boolean } {
  const left = Math.max(0, Math.min(LIVES, Math.floor(livesLeft)) - 1);
  return { livesLeft: left, final: left === 0 };
}

/** A settler's name is only trusted in NPCs' memories when it's plainly a name (§15): letters, spaces, ' and -. */
export const plainName = (name: string): boolean => /^\p{L}[\p{L} '’-]{0,23}$/u.test(name);

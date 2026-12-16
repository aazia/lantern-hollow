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
  /** Dying again within this long of coming back is final (Azia, 2026-12-16: 7 days). */
  redeathMs: 7 * 86_400_000,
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

/** Dying now, having come back to life at `lastReturn` (or never): straight to final death? */
export const deathIsFinal = (lastReturn: number | null, now: number): boolean =>
  lastReturn !== null && now - lastReturn < GHOST.redeathMs;

/** A settler's name is only trusted in NPCs' memories when it's plainly a name (§15): letters, spaces, ' and -. */
export const plainName = (name: string): boolean => /^\p{L}[\p{L} '’-]{0,23}$/u.test(name);

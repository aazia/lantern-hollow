// The journal (arcs.md §6.1): limits and shapes. Pure. The words in it are the player's own and private: drafts are
// never read by AI or code (Azia, 2026-12-16); only a piece the player chooses to share goes to their buddy.
import { GATES } from './config.ts';
export const JOURNAL = {
  /**
   * The journal is off for now (Azia, 2026-12-17): no buddy offers one, no prompts, nothing sent, saves refused. The
   * code and the data stay (migration 33), so turning this on brings it all back. Clients read it too (no J key).
   */
  enabled: false,
  titleMax: 120,
  bodyMax: 20_000,
  /** Entries a player may keep. */
  entriesMax: 200,
  /** A buddy's daily prompt doesn't come round again within this many days (J3), as far as its bank allows. */
  noRepeatDays: 60,
} as const;

/**
 * Depth for the journal (arcs.md §6.1, J2): recognition + continuity averaged over the last GATES.depth.window judged
 * turns of this conversation, without the intimacy bonus (nothing reads what was intimate here). Null before
 * GATES.depth.minTurns turns.
 */
export function journalDepth(turnSums: readonly number[]): number | null {
  const { window, minTurns } = GATES.depth;
  if (turnSums.length < minTurns) return null;
  const last = turnSums.slice(-window);
  return last.reduce((a, b) => a + b, 0) / last.length;
}

/**
 * Today's prompt from a bank of `size` (J3): never one of the last min(noRepeatDays, size - 1) given, so a bank of 20
 * goes round as a shuffled cycle and a bank over 60 never repeats within 60 days. `recent`: indices given in the last
 * noRepeatDays, newest first. `r` in [0, 1).
 */
export function pickPrompt(size: number, recent: readonly number[], r: number): number {
  const avoid = new Set(recent.slice(0, Math.min(JOURNAL.noRepeatDays, size - 1)));
  const open = Array.from({ length: size }, (_, i) => i).filter((i) => !avoid.has(i));
  return open[Math.min(open.length - 1, Math.floor(r * open.length))] ?? 0;
}

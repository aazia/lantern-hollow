// The journal (arcs.md §6.1): limits and shapes. Pure. The words in it are the player's own and private: drafts are
// never read by AI or code (Azia, 2026-12-16); only a piece the player chooses to share goes to their buddy.
import { GATES } from './config.ts';
export const JOURNAL = {
  titleMax: 120,
  bodyMax: 20_000,
  /** Entries a player may keep. */
  entriesMax: 200,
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

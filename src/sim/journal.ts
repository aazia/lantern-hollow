// The journal (arcs.md §6.1): limits and shapes. Pure. The words in it are the player's own and private: drafts are
// never read by AI or code (Azia, 2026-12-16); only a piece the player chooses to share goes to their buddy.
export const JOURNAL = {
  titleMax: 120,
  bodyMax: 20_000,
  /** Entries a player may keep. */
  entriesMax: 200,
} as const;

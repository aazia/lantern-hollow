// The memorial tree (survival.md §16.6): where a settler died for good a tree grows, shaped like them, from a sapling
// to full size over four weeks, and it can never be cleared. Pure: its size is its age.
export const MEMORIAL = {
  growMs: 28 * 86_400_000,
  /** Size when it first appears (a sapling), as a share of full size. */
  sapling: 0.08,
} as const;

/** How grown the tree is, sapling..1. */
export function memorialGrowth(diedAt: number, now: number): number {
  const t = Math.max(0, Math.min(1, (now - diedAt) / MEMORIAL.growMs));
  return MEMORIAL.sapling + (1 - MEMORIAL.sapling) * t;
}

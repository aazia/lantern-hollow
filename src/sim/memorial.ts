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

/**
 * The tree's four stages (Astra's memorial trees, Batch 6, made by Azia with Astra): each is its own model, chosen
 * by growth. A stage starts at its `from` and runs until the next one's; with growth from 0.08 over 28 days the
 * crossings fall on days 3.65, 11.26 and 20.39.
 */
export const MEMORIAL_STAGES = [
  { stage: 'seedling', from: 0 },
  { stage: 'sapling', from: 0.2 },
  { stage: 'young', from: 0.45 },
  { stage: 'mature', from: 0.75 },
] as const;
export type MemorialStage = (typeof MEMORIAL_STAGES)[number]['stage'];

/** Which stage a tree of this growth shows. */
export function memorialStage(growth: number): MemorialStage {
  let s: MemorialStage = 'seedling';
  for (const x of MEMORIAL_STAGES) if (growth >= x.from) s = x.stage;
  return s;
}

/** How far through its stage the tree is, 0..1 (the model's own growing within a stage). Mature runs to growth 1. */
export function memorialStageGrow(growth: number): number {
  const i = MEMORIAL_STAGES.findIndex((x) => x.stage === memorialStage(growth));
  const from = MEMORIAL_STAGES[i]?.from ?? 0,
    to = MEMORIAL_STAGES[i + 1]?.from ?? 1;
  return Math.max(0, Math.min(1, (growth - from) / (to - from)));
}

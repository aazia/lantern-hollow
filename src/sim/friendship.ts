// Friendship change from one judged player turn (npcs.md §5.3). Pure: the judge (an AI) gives scores and flags;
// this code, not the AI, turns them into a delta. Anti-grinding (diminishing returns, daily cap), decay and the
// first-conversation baseline come later and wrap this.
import { VALUE_SCORES, type JudgeScores, type Judgement, type ValueScoreKey } from '../../shared/judge.ts';

/** Tunables (move to the tuning panel with P2). delta = (Σ weight·score) / divisor + offset − flagPenalty·flags. */
export const FRIENDSHIP = {
  weights: { relevance: 1, value: 2, curiosity: 1, specificity: 1, continuity: 2 },
  divisor: 4,
  offset: -1,
  flagPenalty: 2,
  min: -3,
  max: 5,
} as const;

export type ValueWeights = Partial<Record<ValueScoreKey, number>>;

/** An NPC with no cast values gets the original formula: value = insight. */
export const DEFAULT_VALUES: ValueWeights = { insight: 1 };

/**
 * What each NPC values in conversation, from cast-profiles.md ("Values in conversation"); weights sum to 1.
 * A unit test checks these against that doc when it is on the branch.
 */
export const NPC_VALUES: Record<string, ValueWeights> = {
  bagel: { insight: 0.6, warmth: 0.4 },
  simone: { insight: 0.4, warmth: 0.6 },
  hank: { insight: 0.3, warmth: 0.4, practice: 0.3 },
  bernardo: { insight: 0.45, warmth: 0.55 },
  lune: { insight: 0.35, warmth: 0.35, clarity: 0.3 },
  augie: { insight: 0.3, warmth: 0.2, vision: 0.5 },
};

export const valuesFor = (npcId: string): ValueWeights => NPC_VALUES[npcId] ?? DEFAULT_VALUES;

export function checkValues(v: ValueWeights): string[] {
  const errors: string[] = [];
  let sum = 0;
  for (const [k, w] of Object.entries(v)) {
    if (!(VALUE_SCORES as readonly string[]).includes(k)) errors.push(`"${k}" is not a value score`);
    if (typeof w !== 'number' || !Number.isFinite(w) || w < 0)
      errors.push(`"${k}" weight must be a number ≥ 0`);
    else sum += w;
  }
  if (Math.abs(sum - 1) > 1e-9) errors.push(`weights sum to ${sum}, not 1`);
  return errors;
}

/** The NPC's weighted mix of the value scores, 0–3. */
export const valueScore = (s: JudgeScores, v: ValueWeights): number =>
  VALUE_SCORES.reduce((acc, k) => acc + (v[k] ?? 0) * s[k], 0);

export interface FriendshipChange {
  /** What to add to the 0–100 friendship score. */
  delta: number;
  /** The value score used, for the debug view. */
  value: number;
  /** Before flags and clamping, for the debug view. */
  raw: number;
}

export function friendshipDelta(j: Pick<Judgement, 'scores' | 'flags'>, v: ValueWeights): FriendshipChange {
  const { weights: w, divisor, offset, flagPenalty, min, max } = FRIENDSHIP;
  const s = j.scores;
  const value = valueScore(s, v);
  const raw =
    (w.relevance * s.relevance +
      w.value * value +
      w.curiosity * s.curiosity +
      w.specificity * s.specificity +
      w.continuity * s.continuity) /
      divisor +
    offset;
  const flagged = raw - flagPenalty * new Set(j.flags).size;
  return { delta: Math.min(max, Math.max(min, flagged)), value, raw };
}

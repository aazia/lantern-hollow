// Friendship change from one judged player turn (npcs.md §5.3). Pure: the judge (an AI) gives scores and flags;
// this code, not the AI, turns them into a delta. Anti-grinding (diminishing returns, daily cap), decay and the
// first-conversation baseline come later and wrap this.
import { z } from 'zod';
import { VALUE_SCORES, type JudgeScores, type Judgement, type ValueScoreKey } from '../../shared/judge.ts';
import recognitionJson from '../../content/cast/friendship/recognition.json' with { type: 'json' };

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

/** An NPC not in recognition.json: recognition and warmth count equally. */
export const DEFAULT_VALUES: ValueWeights = { recognition: 0.5, warmth: 0.5 };

/** The part of content/cast/friendship/recognition.json (characters') the formula reads: each NPC's `r`. */
export const RecognitionFile = z.object({
  npcs: z.record(z.string(), z.object({ r: z.number().min(0).max(1) }).loose()),
});

/** Friendship by recognition (npcs.md §5.3, Azia 2026-12-15): value = r·recognition + (1 − r)·warmth. */
export function recognitionValues(file: unknown): Record<string, ValueWeights> {
  const { npcs } = RecognitionFile.parse(file);
  return Object.fromEntries(
    Object.entries(npcs).map(([id, { r }]) => [
      id,
      { recognition: r, warmth: Math.round((1 - r) * 1e9) / 1e9 },
    ]),
  );
}

/** Each NPC's weights, from recognition.json. A unit test checks cast-profiles.md says the same. */
export const NPC_VALUES: Record<string, ValueWeights> = recognitionValues(recognitionJson);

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

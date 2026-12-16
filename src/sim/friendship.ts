// Friendship change from one judged player turn (npcs.md §5.3, friendship by recognition, Azia 2026-12-15). Pure:
// the judge (an AI) gives scores and flags; this code, not the AI, turns them into a delta. Anti-grinding
// (diminishing returns, daily cap), decay and the first-conversation baseline come later and wrap this.
import { z } from 'zod';
import { VALUE_SCORES, type JudgeScores, type Judgement, type ValueScoreKey } from '../../shared/judge.ts';
import recognitionJson from '../../content/cast/friendship/recognition.json' with { type: 'json' };

/**
 * Tunables (the client's tuning panel can read these). §5.3 default:
 * delta = (relevance + 3·value + 2·continuity) / 4 − 1, minus flagPenalty per distinct flag, clamped min…max.
 */
export const FRIENDSHIP = {
  weights: { relevance: 1, value: 3, continuity: 2 },
  divisor: 4,
  offset: -1,
  flagPenalty: 2,
  min: -3,
  max: 5,
  /** r for an NPC not in recognition.json: recognition and warmth count equally. */
  defaultR: 0.5,
  /**
   * Gains stop at this much per NPC per player per New York day (npcs.md §5.3); losses are never capped. Silent: the
   * NPC talks and remembers as usual. [DEFAULT, Azia to confirm] (agreed with characters, 2026-12-16)
   */
  dailyGainCap: 10,
} as const;

/** The part of content/cast/friendship/recognition.json (characters') the formula reads: each NPC's `r`. */
export const RecognitionFile = z.object({
  npcs: z.record(z.string(), z.object({ r: z.number().min(0).max(1) }).loose()),
});

/** Each NPC's r: how much recognition weighs against warmth. */
export function recognitionR(file: unknown): Record<string, number> {
  const { npcs } = RecognitionFile.parse(file);
  return Object.fromEntries(Object.entries(npcs).map(([id, { r }]) => [id, r]));
}

/** From recognition.json. A unit test checks cast-profiles.md says the same. */
export const NPC_R: Record<string, number> = recognitionR(recognitionJson);

export const rFor = (npcId: string): number => NPC_R[npcId] ?? FRIENDSHIP.defaultR;

/** Weights over the value scores, as a cast file states them (shared/cast.ts `values`): { recognition: r, warmth: 1 − r }. */
export type ValueWeights = Partial<Record<ValueScoreKey, number>>;

/** Problems with a set of value weights ([] when valid): known value scores, each ≥ 0, summing to 1. */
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

/** value = r·recognition + (1 − r)·warmth, 0–3. */
export const valueScore = (s: JudgeScores, r: number): number => r * s.recognition + (1 - r) * s.warmth;

export interface FriendshipChange {
  /** What to add to the 0–100 friendship score. */
  delta: number;
  /** The value score used, for the debug view. */
  value: number;
  /** Before flags and clamping, for the debug view. */
  raw: number;
}

/** A delta after the daily cap, given what this player already gained with this NPC today (New York day). */
export function capDailyGain(delta: number, gainedToday: number): number {
  if (delta <= 0) return delta;
  return Math.max(0, Math.min(delta, FRIENDSHIP.dailyGainCap - Math.max(0, gainedToday)));
}

export function friendshipDelta(j: Pick<Judgement, 'scores' | 'flags'>, r: number): FriendshipChange {
  const { weights: w, divisor, offset, flagPenalty, min, max } = FRIENDSHIP;
  const s = j.scores;
  const value = valueScore(s, r);
  const raw = (w.relevance * s.relevance + w.value * value + w.continuity * s.continuity) / divisor + offset;
  const flagged = raw - flagPenalty * new Set(j.flags).size;
  return { delta: Math.min(max, Math.max(min, flagged)), value, raw };
}

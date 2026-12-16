// The friendship judge's output (npcs.md §5.3): scores and flags only. The friendship change is computed in code
// (src/sim/friendship.ts) from these, never sent by the AI, so a judgement can't carry a delta (strict objects).
import { z } from 'zod';

/**
 * Every score the judge returns, 0–3 each. `recognition` (did the player understand this NPC in its own way, from
 * content/cast/friendship/recognition.json) and `warmth` are what friendship weighs now (§5.3, Azia 2026-12-15); insight,
 * practice, clarity and vision stay until the judge prompt is reworked, and nothing weighs them meanwhile.
 */
export const JUDGE_SCORES = [
  'relevance',
  'recognition',
  'insight',
  'curiosity',
  'specificity',
  'continuity',
  'warmth',
  'practice',
  'clarity',
  'vision',
] as const;
export type JudgeScoreKey = (typeof JUDGE_SCORES)[number];

/** The scores an NPC's values can weight. */
export const VALUE_SCORES = ['recognition', 'warmth', 'insight', 'practice', 'clarity', 'vision'] as const;
export type ValueScoreKey = (typeof VALUE_SCORES)[number];

export const Score = z.number().int().min(0).max(3);

/** All ten, always: NPCs that don't weight a score ignore it, but the judge still returns it. */
export const JudgeScores = z.strictObject(
  Object.fromEntries(JUDGE_SCORES.map((k) => [k, Score])) as Record<JudgeScoreKey, typeof Score>,
);
export type JudgeScores = z.infer<typeof JudgeScores>;

export const JudgeFlag = z.enum(['flattery', 'name_drop', 'off_topic', 'rude', 'repetition', 'low_effort']);
export type JudgeFlag = z.infer<typeof JudgeFlag>;

export const Judgement = z.strictObject({
  scores: JudgeScores,
  flags: z
    .array(JudgeFlag)
    .max(JudgeFlag.options.length)
    .refine((f) => new Set(f).size === f.length, 'flags must be unique'),
  /** One sentence in the NPC's voice, for the debug panel. */
  reason: z.string().trim().min(1).max(200),
  topics: z.array(z.string().trim().min(1).max(40)).max(5),
  /** A quote-bank id (shared/quotes.ts) or null. */
  quote_used: z.string().max(80).nullable(),
});
export type Judgement = z.infer<typeof Judgement>;

/** The reply and the judgement come from one call (§5.3). */
export const DialogueTurn = Judgement.extend({ reply: z.string().trim().min(1).max(600) });
export type DialogueTurn = z.infer<typeof DialogueTurn>;

// The friendship judge's output (npcs.md §5.3): scores and flags only. The friendship change is computed in code
// (src/sim/friendship.ts) from these, never sent by the AI, so a judgement can't carry a delta (strict objects).
import { z } from 'zod';

/**
 * The four scores the judge returns, 0–3 each (npcs.md §5.3, friendship by recognition, Azia 2026-12-15):
 * relevance (answers what the NPC said, or the moment), recognition (meets THIS NPC's "recognised when" from
 * content/cast/friendship/recognition.json), continuity (builds on earlier talk) and warmth (kindness, care, being there).
 */
export const JUDGE_SCORES = ['relevance', 'recognition', 'continuity', 'warmth'] as const;
export type JudgeScoreKey = (typeof JUDGE_SCORES)[number];

/** The scores friendship weighs per NPC: value = r·recognition + (1 − r)·warmth (src/sim/friendship.ts). */
export const VALUE_SCORES = ['recognition', 'warmth'] as const;
export type ValueScoreKey = (typeof VALUE_SCORES)[number];

/** 0–3, as an enum: structured outputs can't enforce min/max, and an open number can run away to the token cap. */
export const Score = z.literal([0, 1, 2, 3]);

/** All four, always. */
export const JudgeScores = z.strictObject(
  Object.fromEntries(JUDGE_SCORES.map((k) => [k, Score])) as Record<JudgeScoreKey, typeof Score>,
);
export type JudgeScores = z.infer<typeof JudgeScores>;

/** Each costs the same (FRIENDSHIP.flagPenalty), counted once. `show_off`: lecturing or displaying knowledge at the NPC. */
export const JudgeFlag = z.enum([
  'flattery',
  'show_off',
  'name_drop',
  'off_topic',
  'rude',
  'repetition',
  'low_effort',
]);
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

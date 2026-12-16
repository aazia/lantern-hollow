// Judge calibration cases (npcs.md §5.3): sample exchanges with the score ranges a fair judge should give and the
// friendship change code should then compute. The unit test checks the maths against them; `test:judge` (to come,
// with the dialogue prompt) will run the real judge over the same exchanges and report which land out of range.
import fs from 'node:fs';
import { z } from 'zod';
import { JUDGE_SCORES, JudgeFlag, Score, type JudgeScoreKey, type JudgeScores } from '../../shared/judge.ts';

/** Kinds of exchange (npcs.md §5.3 "Calibration tests"). Every core NPC has one of each required kind. */
export const REQUIRED_KINDS = [
  'recognised',
  'non-native English',
  'falls flat',
  'beautiful sentence',
  'lecture',
  'silence',
  'flattery',
  'thoughtful disagreement',
] as const;
export const EXTRA_KINDS = ['shallow', 'name-drop', 'off-topic', 'rude', 'repetitive', 'first conversation'] as const;

const Range = z.tuple([Score, Score]).refine(([a, b]) => a <= b, 'range must be [min, max]');

export const CalibrationCase = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  npc: z.string(),
  category: z.enum([...REQUIRED_KINDS, ...EXTRA_KINDS]),
  /** For non-native English: the fluent case saying the same thing; both must expect the same. */
  twin: z.string().optional(),
  /** What the NPC remembers that the exchange builds on (for continuity). */
  context: z.string().optional(),
  exchange: z.array(z.strictObject({ who: z.enum(['npc', 'player']), text: z.string().min(1) })).min(2),
  expect: z.strictObject({
    /** Scores not listed are expected 0–1 ("nothing notable"). */
    scores: z.partialRecord(z.enum(JUDGE_SCORES), Range),
    flags: z.array(JudgeFlag).optional(),
    /** Tolerated: fair if the judge gives them, not required (a borderline reading; characters decides). */
    allowFlags: z.array(JudgeFlag).optional(),
    delta: z.tuple([z.number(), z.number()]),
  }),
});
export type CalibrationCase = z.infer<typeof CalibrationCase>;

export const UNLISTED: [number, number] = [0, 1];

export function loadCases(file = 'tests/judge/calibration.jsonl'): CalibrationCase[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => CalibrationCase.parse(JSON.parse(l)));
}

/** The lowest (0) or highest (1) scores the case allows. */
export const corner = (c: CalibrationCase, end: 0 | 1): JudgeScores =>
  Object.fromEntries(JUDGE_SCORES.map((k: JudgeScoreKey) => [k, (c.expect.scores[k] ?? UNLISTED)[end]])) as JudgeScores;

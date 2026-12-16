# Judge calibration (npcs.md §5.3)

`calibration.jsonl`: sample exchanges, one per line, with the score ranges a fair judge should give, the flags it
should raise, and the friendship change code should compute from them (`expect.delta`). Scores a case doesn't list
are expected 0–1. Schema and loader: `cases.ts`.

- `tests/unit/friendship.test.ts` checks the maths: for every case, the delta at both corners of its score ranges
  falls inside `expect.delta` for that NPC's weights (src/sim/friendship.ts).
  Since friendship became recognition (Azia, 2026-12-15) the weights are `recognition` r and `warmth` 1 − r from
  `content/cast/friendship/recognition.json`; the cases' old value ranges (insight, and practice/clarity/vision) were carried
  over as `recognition` until task 9 rewrites the cases against the new criteria.
- `npm run test:judge` (to come with the dialogue prompt) runs the real judge over the same exchanges and reports
  which land out of range. Target: about 25 cases per core NPC; there are about 5 each now.

Categories: deep, shallow, flattery, name-drop, thoughtful disagreement, short-but-brilliant, non-native English,
off-topic, rude, repetitive, first conversation, warmth, continuity, and the character values practice (Hank),
clarity (Lune), vision (Augie). Fairness rules apply: style, spelling and fluency never lower a score.

# Judge calibration (npcs.md §5.3, friendship by recognition)

`calibration.jsonl`: sample exchanges, one per line, with the score ranges a fair judge should give (the four
scores: relevance, recognition, continuity, warmth), the flags it should raise, and the friendship change code
should compute from them (`expect.delta`). Scores a case doesn't list are expected 0–1. Schema, kinds and loader:
`cases.ts`. Each case is written from its NPC's own lines in `content/cast/friendship/recognition.json`.

- **Kinds.** Every core NPC has one case of each required kind: recognised, non-native English (the same thought
  as the recognised case, in broken English: `twin`, and it must expect exactly the same), falls flat, beautiful
  sentence, lecture (`show_off`), silence, flattery, thoughtful disagreement. Plus two extra kinds each (shallow,
  name-drop, off-topic, rude, repetitive, first conversation), every extra kind at least twice across the cast.
  25 per NPC (150): the first 10 each by backend2, 15 more each by characters, from the same recognition lines.
- **The maths** (`tests/unit/friendship.test.ts`): for every case the delta at both corners of its score ranges
  falls inside `expect.delta` for that NPC's r; a beautiful sentence beats a lecture for every NPC; quiet company
  and first conversations always deepen friendship.
- **The real judge** (`tests/judge/run.ts`; `npm run test:judge` once backend adds the script): each case through
  the dialogue model with `judgeSection` (`src/sim/prompts/judge.v1.ts`), the exchange as nonce-tagged records.
  Reports scores out of range, missing or extra flags and deltas out of band, per NPC.
  - `--llm mock` (default): free pipeline check. `live` / `record`: needs `ANTHROPIC_API_KEY`, about $0.12 for all
    cases. `replay` reads `tests/fixtures/llm/`. `--npc bagel` for one NPC; `--check` exits 1 if a case
    is out of range that isn't in `baseline.json` (the known misses of the last recorded run), or a fixture is missing.
  - **CI** replays the recorded answers (`--llm replay --check`, free). After changing the judge prompt or a case,
    re-record (`--llm record`, costs a little, Azia's OK) and, once the misses are reviewed,
    `--llm replay --write-baseline`. Recorded 2026-12-16: 43 of 150 out of range, $0.03.
  - Run it after any change to the judge prompt and report which cases are out of range (CLAUDE.md §10).

Fairness rules apply everywhere: spelling, grammar, length and fluency never lower a score; silence or plain company
is never low effort when it fits; one beautiful sentence can beat a lecture.

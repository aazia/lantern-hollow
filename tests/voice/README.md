# Voice attribution (living-npcs.md §14.9)

The blind test: a judge model reads unlabelled NPC lines plus every voice bible and guesses who said each.
Target: ≥ 85% correct per NPC; the report names the pairs that blur together.

- Set and key: `content/cast/eval/voice-attribution.jsonl` and `.key.json` (characters). The key never reaches the
  judge. Later sets (lines from the fast-forward sim) use the same shape: pass `--set` and `--key`.
- Logic (pure, unit-tested in `tests/unit/voice-eval.test.ts`): `src/sim/voiceEval.ts`.
- Runner: `npm run test:voice -- --llm live --check` (until the script exists: `npx tsx tests/voice/run.ts`).
  - `mock` (default): stand-in judge, free, checks the pipeline only.
  - `live` / `record`: needs `ANTHROPIC_API_KEY`; one call to the `eval` model (`SIM_CONFIG.models.eval`),
    about $0.10. `record` saves the answer to `tests/fixtures/llm/` for `replay`.
  - `--check` exits 1 below target (not in mock). The report goes to `reports/voice-<date>-<mode>.md`.
- Run after any voice bible, prompt or model change (engineering.md §19).

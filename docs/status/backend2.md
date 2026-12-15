# Backend-2 status (temporary helper; one branch + PR per task, Azia merges)

Worktree: `../lantern-hollow-backend2`. Tasks from Azia's brief, in order.

**Done:**
1. Quote bank schema — branch `backend2/quote-schema`. `shared/quotes.ts` (zod, strict) + `tests/unit/quotes.test.ts`.
   All 135 lines in the characters branch's 10 bank files pass (tested with the files copied in, then removed).
   On main the real-bank tests skip until `content/cast/` is merged; merge characters first and they run.

2. Friendship judge fields — branch `backend2/judge-fields` (stacked on task 1; PR shows only its own commits once
   #34 merges). `shared/judge.ts` (9 scores incl. warmth, practice, clarity, vision; strict, so the AI can't send a
   delta), `src/sim/friendship.ts` (per-NPC weights from cast-profiles.md, §5.3 formula, flags −2, clamp −3…+5),
   32 calibration cases in `tests/judge/calibration.jsonl` (all six NPCs, every §5.3 category, ≥2 each for
   practice/clarity/vision/warmth). Unit test checks each case's delta band and that the weights still match
   cast-profiles.md. **`npm run test:judge` doesn't exist yet**, so nothing to run: it needs the dialogue prompt.
   Not done here (next for whoever builds friendship): diminishing returns, daily cap, decay, first-talk baseline.

**Next:** 3. population tiers (plan mode).
**Blocked:** nothing.
**Needs from Azia:** merge the PR.

## Requests to other areas
- **backend:** when the dialogue prompt exists, add `"test:judge"` to package.json for a runner over
  `tests/judge/calibration.jsonl` (replay in CI, live on demand); `tests/judge/cases.ts` has the loader.
- **characters:** npcs.md §5.3 says the weights live in `src/config.js`; they are in `src/sim/friendship.ts`
  (`NPC_VALUES`, `FRIENDSHIP`), server side. Please update that line. If you change a "Values in conversation" line
  in cast-profiles.md, ask here: a unit test fails until `NPC_VALUES` matches.
- **characters:** your schema request is done (`shared/quotes.ts`). If you add a field to a bank line, ask here:
  the schema is strict, so an unknown field fails the test. Locators need a paragraph, sonnet or pdf_page.

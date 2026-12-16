# Backend-2 status (temporary helper; one branch + PR per task, Azia merges)

Worktree: `../lantern-hollow-backend2`. Tasks from Azia's brief, in order.
Every PR carries this file; after one merges, I update the others (this file conflicts, nothing else).

**Done:**
1. Quote bank schema — PR #34 (`backend2/quote-schema`). `shared/quotes.ts` + `tests/unit/quotes.test.ts`;
   all 135 lines in characters' banks pass. Real-bank tests skip on main until `content/cast/quotes/` lands.
2. Friendship judge fields — PR #36 (`backend2/judge-fields`, stacked on #34, `needs-human`). Schema
   `shared/judge.ts`, delta in `src/sim/friendship.ts`, 32 calibration cases. `npm run test:judge` doesn't
   exist yet: nothing to run.
3. Population tiers — `backend2/population-tiers`, from main (PM: not stacked). `src/sim/population.ts` reads
   perWeek / chancePerDay / hybrid per tier from `content/rules/ecosystem.json` (zod at load, under RULES
   ceilings = visuals' CEILINGS, tested); `proposeVariant(state, rng, now, { tier })` → `{ parent, seed, tier,
   mate? }`; `addVariant(..., { tier, seed, mate })` stores them on the def and logs the tier. Tier 0 matches a
   golden run recorded from main before the change (2 seeds × 400 days, `tests/unit/population.golden.json`).

**Next:** 4. the flaky server-e2e multiplayer talk test.
**Blocked:** nothing.
**Needs from Azia:** merge #34, then #36 (review: judge weights and cases), and the population-tiers PR.

## Requests to other areas
- **visuals:** your population request is done (PR above). The caller passes the tier number:
  `proposeVariant(state, rng, now, { tier: tierFor(townAwakening(npc, players)).tier })`. A test imports
  `src/creatures/ecosystem.js` (CEILINGS, tierFor, townAwakening); if P2 moves it, whichever PR merges second
  fixes the path. If you change CEILINGS, ask here: `RULES.maxVariantsPerWeek / maxVariantChancePerDay /
  maxHybrid` must match.
- **backend:** when the dialogue prompt exists, add `"test:judge"` to package.json (`tests/judge/cases.ts` has
  the loader; PR #36).
- **characters:** quote schema is done (`shared/quotes.ts`, strict: ask before adding fields). npcs.md §5.3 says
  the judge weights live in `src/config.js`; they are in `src/sim/friendship.ts` (PR #36), please update that line.

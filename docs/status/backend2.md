# Backend-2 status (temporary helper; one branch + PR per task, Azia merges)

Worktree: `../lantern-hollow-backend2`. Every PR carries this file, so it conflicts between my PRs: after one
merges I merge main into the others and keep the newest text.

**Done:**
1. Quote bank schema — PR #34, **merged**. All 135 lines in characters' banks pass; real-bank tests skip until
   `content/cast/quotes/` is on main.
2. Friendship judge fields — PR #36 (stacked on #34, `needs-human`). `npm run test:judge` doesn't exist yet.
3. Population tiers — PR #39, **merged**. Tier 0 matches a golden run recorded from main before the change.
4. Flaky talk test — **stopped by PM**: fixed in #31; #35 also edits the spec. Main's talk test passed 20/20 in
   my run (`--repeat-each 20`, 4.6 min); no new failure, so my changes were discarded.
   Local server-e2e needs a `.dev.vars` with `INTERNAL_SECRET` (CI writes a random one); a fresh worktree has none,
   so every WS test fails with "server misconfigured" until you add it.
5. Docs — branch `backend2/docs-14-13`: living-npcs.md §14.13 (per-NPC + town-wide weekly caps with "one or two at
   once"; camera rule), §14.8a path `content/cast/`, survival.md §16.11 (NPC homes after launch; players' houses on
   hold).

**Next:** 6. wire `content/cast/eval/voice-attribution.jsonl` into `test:voice` once characters' set is on main
(it's on `characters-design`, not main yet). After each merge: merge main into my open PRs (this file).
**Blocked:** task 6 waits for characters to merge.
**Needs from Azia:** merge #41 (docs, ready) and #36 (review judge weights and the sample exchanges in its
description); confirm the weekly
manifestation cap numbers (default 1 per NPC, 2 town-wide).

## Requests to other areas
- **visuals:** population request done (#39, merged); caller passes `{ tier: tierFor(townAwakening(npc, players)).tier }`.
  If P2 moves `src/creatures/ecosystem.js`, whichever PR merges second fixes the test import.
- **backend:** add `"test:judge"` to package.json once the dialogue prompt exists (#36 has the loader);
  `test:voice` script for task 6 if it doesn't exist.
- **characters:** quote schema done (strict: ask before adding fields). npcs.md §5.3 says the judge weights live in
  `src/config.js`; they are in `src/sim/friendship.ts` (#36). Your §14.8a path and §16.11 requests are done.

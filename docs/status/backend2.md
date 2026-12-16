# Backend-2 status (temporary helper; one branch + PR per task, Azia merges)

Worktree: `../lantern-hollow-backend2`. Every PR carries this file, so it conflicts between my PRs: after one
merges I merge main into the others and keep the newest text.

**Done:**
1. Quote bank schema — PR #34, **merged**. All 135 lines in characters' banks pass; real-bank tests skip until
   `content/cast/quotes/` is on main.
2. Friendship judge fields — PR #36, approved by Azia; main (with #42's bundle fix) merged in; the PM merges when green. `npm run test:judge` doesn't exist yet.
3. Population tiers — PR #39, **merged**. Tier 0 matches a golden run recorded from main before the change.
4. Flaky talk test — **stopped by PM**: fixed in #31; #35 also edits the spec. Main's talk test passed 20/20 in
   my run (`--repeat-each 20`, 4.6 min); no new failure, so my changes were discarded.
   Local server-e2e needs a `.dev.vars` with `INTERNAL_SECRET` (CI writes a random one); a fresh worktree has none,
   so every WS test fails with "server misconfigured" until you add it.
5. Docs — PR #41, **merged**: living-npcs.md §14.13 (per-NPC + town-wide weekly caps with "one or two at
   once"; camera rule), §14.8a path `content/cast/`, survival.md §16.11 (NPC homes after launch; players' houses on
   hold).

7. Creature DNA — PR on `backend2/creature-dna` (shape confirmed by visuals). `src/sim/dna.ts` + hooks in
   `population.ts`; DNA is off unless the state has it and the caller passes the gene rules, so counts and #39's
   golden run are unchanged. Tests read `tests/unit/fixtures/genes.json` (same shape as visuals' file) until
   `content/rules/genes.json` is on main: then I switch the import and delete the fixture.
   After a year of daily hunting (4 seeds): size −13…−31 and visibility −8…−27 vs ≈0 unhunted; hue ±4.

**Next:** task 6 (voice-attribution → test:voice, unblocked: #40 merged), as its own PR. Then switch DNA tests to
the real genes.json when it lands.
**Blocked:** nothing.
**Found (not fixed, not mine to change in the DNA PR):** `tests/unit/openers.test.ts` "never opens on someone while
busy talking with another player" fails now and then in the full unit run (once here; 0/30 alone). Cause: it
waits a fixed 5 ms for Wren's turn to take the conversation lease before Kip walks up; under parallel load 5 ms
isn't enough. Fix: wait for an observable signal (e.g. poll until the NPC's lease is held, or until the
`npcThinking` beat is sent) instead of the timer.
**Needs from Azia:** nothing.

## Requests to other areas
- **visuals:** DNA built against your confirmed shape. The sim reads `genes[].id` and `genes[].range`,
  `quirks.{missing,damaged,oddEye}.{newPerBirth,inherit,acquired}` and `defaultAllowedQuirks` (zod, loose: your
  extra fields are fine). Species DNA in the sim is `def.dna = { parts: [part types in genome order], forbid }`;
  quirk indexes are part index + 1. A drift variety carries `def.drift = { geneId: mean }` for expressGenes.
- **(done) visuals — creature DNA gene list (PM: `content/rules/genes.json` is the single source) (task 7, Azia's decision 19:25):** every creature is an
  individual: `{ id, seed, born, g: [7 ints], quirk }` on top of its species genome. Genes are ints −100…100 =
  −1…+1 of the gene's **individual range**; 0 = the species genome exactly.

  | Gene | Expresses on the genome | Range at ±100 | Selection in the sim |
  |---|---|---|---|
  | `hue` | shift every palette hue except `eye` | ±12° | none (neutral) |
  | `light` | palette lightness | ±0.08 | darker = less visible (camouflage) |
  | `contrast` | `pattern.contrast` offset | ±0.15 | lower = less visible |
  | `size` | `size` × (1 + x) | ±10% | bigger = more meat, needs more food, hunters pick it |
  | `build` | offset on the plan's first morph | ±0.12 | none |
  | `patternScale` | `pattern.scale` × (1 + x) | ±15% | none |
  | `partScale` | every part's `scale` × (1 + x) | ±10% | none |

  `quirk`: `missingPart` (index+1 of a non-eye part that's absent; congenital, inherited 25% of the time, 2% new
  per birth) and `damagedPart` (index+1 of a nicked or torn part; acquired from surviving an attack, never
  inherited). Eyes never go missing. `seed` is for anything cosmetic you want per individual.
  **Asks:** (1) confirm or change genes and ranges (all within tier 0: hue 25°, size 15%); (2) where the list
  lives: I propose data in `content/rules/genes.json` (yours), read by your `schema.js` and by the sim (strict-TS
  `src/sim` shouldn't import client JS); if you'd rather keep it in `schema.js`, I mirror it with a test that
  they match; (3) an `expressGenes(genome, dna)` in schema.js that applies an individual (or a variety's drift)
  to a sanitized genome and re-clamps to LIMITS. A drifted species becomes a named variety through the existing
  variant flow (same tier caps), carrying `drift: { gene means }` for you to bake in.
- **visuals:** population request done (#39, merged); caller passes `{ tier: tierFor(townAwakening(npc, players)).tier }`.
  If P2 moves `src/creatures/ecosystem.js`, whichever PR merges second fixes the test import.
- **backend (task 7, nothing needed for its PR):** when population is persisted in the Town DO, store its `dna`
  (individuals and gene-pool history) per species, ≤ ~80 KB total at the 2000-creature cap, with a
  schemaVersion; and a message that sends clients the individuals near them (id, seed, genes, quirk).
- **backend:** `openers.test.ts` fixed 5 ms wait (see Found above), if you'd like it fixed before I get to it.
- **characters:** when creatures show their individual looks in game, the tent frog may want a help line about
  why no two puffhoppers look the same (npcs.md §5.9).
- **backend:** add `"test:judge"` to package.json once the dialogue prompt exists (#36 has the loader);
  `test:voice` script for task 6 if it doesn't exist.
- **characters:** quote schema done (strict: ask before adding fields). npcs.md §5.3 says the judge weights live in
  `src/config.js`; they are in `src/sim/friendship.ts` (#36). Your §14.8a path and §16.11 requests are done.

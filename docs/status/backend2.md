# Backend-2 status (temporary helper; one branch + PR per task, Azia merges)

**2026-12-17 (chat reactions A):** #468 (group talk A) and #475 (hold for talk) merged. Open: #487 (group talk B
+ talkLeave), #488 (little: group care confirmed), #8 A chat reactions (migration 37). Next: #8 B (eavesdrop,
caught banks from characters/caught), fallbackLines wiring, then #9 (gardening).

Worktree: `../lantern-hollow-backend2`. Every PR carries this file, so it conflicts between my PRs: after one
merges I merge main into the others and keep the newest text.

**Done:**
1. Quote bank schema — PR #34, **merged**. All 135 lines in characters' banks pass; real-bank tests skip until
   `content/cast/quotes/` is on main.
2. Friendship judge fields — PR #36, **merged**.
3. Population tiers — PR #39, **merged**. Tier 0 matches a golden run recorded from main before the change.
4. Flaky talk test — **stopped by PM**: fixed in #31; #35 also edits the spec. Main's talk test passed 20/20 in
   my run (`--repeat-each 20`, 4.6 min); no new failure, so my changes were discarded.
   Local server-e2e needs a `.dev.vars` with `INTERNAL_SECRET` (CI writes a random one); a fresh worktree has none,
   so every WS test fails with "server misconfigured" until you add it.
5. Docs — PR #41, **merged**: living-npcs.md §14.13 (per-NPC + town-wide weekly caps with "one or two at
   once"; camera rule), §14.8a path `content/cast/`, survival.md §16.11 (NPC homes after launch; players' houses on
   hold).

7. Creature DNA — PR #44, **merged** (tuning defaults accepted by Azia) on `backend2/creature-dna` (shape confirmed by visuals). `src/sim/dna.ts` + hooks in
   `population.ts`; DNA is off unless the state has it and the caller passes the gene rules, so counts and #39's
   golden run are unchanged. Tests read visuals' `content/rules/genes.json` (#55); the fixture is gone (#72,
   **merged**).
   After a year of daily hunting (4 seeds): size −13…−31 and visibility −8…−27 vs ≈0 unhunted; hue ±4.

8. Items + chat (client's request) — PR #49, **merged**, on `backend2/items-chat`. `shared/items.ts`: ItemDef (kind, rarity, stack,
   tags, tradable, food {hunger, energy, risk, spoils}, tool {actions}), ItemStack {item, qty, madeAt}, Inventory
   {capacity, items}, `checkItems`, `checkInventory`, `freshness`. `chat` client message (≤ 300, trimmed) and
   `chat` + `inventory` server messages in `shared/messages.ts` (additive: protocol stays 1). The Town relays chat
   to everyone (reliable, a retried msgId once, rate-limited 5 burst / 1 per s, never logged).

6. Voice attribution → test:voice — PR #52, **merged**, on `backend2/voice-attribution`. `src/sim/voiceEval.ts` (set check, judge
   prompt without the key, scoring: per-NPC accuracy, who blurs into whom, a skipped line fails) and the runner
   `tests/voice/run.ts` (mock by default; `--llm live --check` for the real run, ~$0.10). New `eval` job kind:
   `claude-sonnet-5-5` [DEFAULT]. Not run live yet (no API key in this worktree, and a live run is Azia's call).

9. Friendship by recognition, step 1 — PR #58, **merged** into #53: weights recognition r / warmth 1 − r from
   `content/cast/friendship/recognition.json`.

   Task 9 proper — PR #76, **merged**, on `backend2/recognition-judge` (plan approved by Azia). `shared/judge.ts`: four scores
   (relevance, recognition, continuity, warmth) + `show_off`; `src/sim/friendship.ts`: the §5.3 formula
   (relevance + 3·value + 2·continuity)/4 − 1, `rFor(npc)` from recognition.json; `src/sim/prompts/judge.v1.ts`:
   `judgeSection(npc)` (its recognition lines + fairness rules) for P8 to append to dialogue prompts; 60 calibration
   cases (10 per NPC); `tests/judge/run.ts` (mock by default, live ~$0.05 on the dialogue model; not run live).
   Conversation depth = recognition + continuity (+ intimacy): Azia approved; decision file in the PR.

10. Colour forms (characters' #68) — PR #83, **merged**, on `backend2/colour-forms` (plan approved by Azia, shape confirmed by
    visuals). `src/sim/dnaForms.ts` (pure, client-importable: `visibleForm`, frequencies, inheritance) + hooks in
    `dna.ts`: one form gene with two copies, dominant/recessive, unique (≤ 1 alive), `forbidForms`, 1-in-500
    mutation per copy, `sx`, form counts and allele frequencies in the gene pool, hunted creatures report their form.
    Forms have their own random stream: genes, counts and #39's golden run are unchanged. Tests read
    visuals' real presets (#160).

11. Judge cases to 150 — PR #85, **merged**: characters' 90 drafts (#82, reviewed: schema, ids, bands, twins)
    appended to `tests/judge/calibration.jsonl` (25 per NPC); draft folder deleted.
12. `test:judge` script — PR #86, **merged**, on `backend2/test-judge-script` (PM asked me to, so backend1 needn't): the npm
    script (mock by default), `tests/judge` in tsconfig's include, and a CI step (mock, ~2 s, a pipeline check).
    It becomes `--llm replay --check` once a live `--llm record` run (~$0.12) saves fixtures: **PM is asking Azia;
    not run until her yes.**

13. Survival basics, sim side (PM's task 11; plan approved by Azia) — PR #91, **merged**, on `backend2/survival-sim`. Pure rules:
    `src/sim/needs.ts` (hunger online/offline at 10%, near death not death, the pantry), `inventory.ts` (stacking,
    batches, best food, spoilage value), `skills/` (skills, scavenging with world caps, gathering, gardening hook,
    hunting hook) and `survival.ts`, the seam backend1 builds storage on (split agreed with backend1 and PM):
    `apply(player, world, action, ctx) → { player, world, events } | { error }`, `tick`, `returnFromAway`,
    `newPlayer`, `newWorld`, `validatePlayer`, `SURVIVAL_VERSION`. 30-day fast-forward with 4 settlers in
    `tests/unit/survival-ff.test.ts`. Numbers: `SURVIVAL` in `src/sim/config.ts`.

14. Survival content — PR #96, **merged**, on `backend2/survival-content` (PM: I own the numbers, tables and ids; characters the
    words). `content/items.json` = characters' 66 items (#93, `docs/design/drafts/items-draft.md`), copied as is;
    `content/rules/scavenging.json` (4 drop tables by spot kind, 24 placeholder spots, 12 gather nodes) and
    `content/rules/harvests.json` (6 crops, 8 hunted species). `parseSurvivalContent` in `src/sim/survival.ts` loads
    and cross-checks them (backend1 calls it at load). Survival tests now run on the real items, crops and yields.

15. Live judge run (Azia's yes via the PM) — PR #101, **merged**, on `backend2/judge-fixtures`: 150 recorded answers in
    `tests/fixtures/llm/` (cost $0.0277), CI now `test:judge -- --llm replay --check` against
    `tests/judge/baseline.json` (the 43 current misses), so only new misses fail. Misses reported to the PM. Bernardo re-recorded after the Forum rename ($0.0049; one new miss, `bernardo-repetitive`); 27 stale recordings removed. Standing rule: decision file `2026-12-16-backend2-judge-rerecording.md` (≤ $0.25 a week).

17. Founder spread (PM, for Azia's "more obvious differences") — PR on `backend2/founder-spread`: `DNA.foundSpread`
    50 → 100 (typical founder ±33, extremes reachable); the meat test follows the size range, and the neutral-drift
    limit scales with the spread. Size range 0.1 → 0.15 is visuals' `genes.json` edit (tier-0 cap).

18. Judge prompt v2 (PM: fairness to short and shy players first) — PR #116, **merged**, on `backend2/judge-prompt-fix`: one flag per
    fault, shallow is never low_effort/off_topic, a lecture is not also a name-drop; characters' falls-flat ranges.
    132/150 in range (was 107). Re-records this week under the standing OK: $0.0049 + $0.0050 + $0.0303 + $0.0051 +
    $0.0297 = $0.075 of $0.25.

16. Creatures out near players (Hank slice's hunt; shape agreed with backend1, PM's order) — PR on
    `backend2/creatures-out`: `src/sim/creatures.ts` `spawnNear` (who's out near each player, from living
    individuals, in visuals' spawn zones; retires `left`/`died`), `stepCreatures` (wander in zone, graze, flee a close
    player, sleep outside the role's active time), `creatureState` (backend1's snapshot entry), `parseCreatureId`.
    Numbers: `CREATURES` in `src/sim/config.ts` [DEFAULT]. Spawn zones: visuals' `content/world/spawns.json`
    (`{ species: [{ x, z, r, time?, alt? }] }`), a test fixture until then.

20. Judge prompt v3 (characters' lines; PM OK) — PR on `backend2/judge-followup`, stacked on #116: 134/150.
    Week's re-records: $0.105 of $0.25.

19. Gate defaults (PM) — PR on `backend2/gate-defaults`: `GATES` in `src/sim/config.ts` [DEFAULT] with pure
    helpers in `src/sim/gates.ts`: conversation depth (deep 3 turns guidance off; journal 4 + friendship 40), the
    Forum's start (involvement 60), hostility (wronged 25, danger 60 held 48 h, wronged visitor 30%);
    `FRIENDSHIP.dailyGainCap` 10 with `capDailyGain`. SURVIVAL's [DEFAULT] markers dropped (Azia kept them).
    Colour-forms paths now point at `docs/design/specs/`. Requests below for npcs.md and arcs.md.

21. Task 13, Well-keeper section lookup (Azia's plan approval) — PR on `backend2/wellkeeper-lookup`: CLAUDE.md +
    index, `read` ids, one round, `DOC_LOOKUP` [DEFAULT]; bundle adds specs/ and hall/. Live check 0.67¢.

22. Task 12, the director (plan approved) — PR on `backend2/director`: `src/sim/director.ts`, `DIRECTOR` [DEFAULT],
    `server/core/director.ts` + migration 10. 30-day FF: ~6 talks/day, busiest pair 10%. Next: 7b (plan to the PM).

23. 7b-1 (plan approved by the PM) — PR on `backend2/npc-talk-ambient`, stacked on #137: `npcLine`, the ambient
    bank as the voice for now (`shared/ambient.ts`, `src/sim/ambient.ts`, `server/core/npc-talk.ts`, migration 11),
    `meetM` 20. Next: 7b-2 (AI talk), then 7b-3 (The Forum writer), then the five NPCs, one PR each.

24. 7b-2 — PR on `backend2/npc-talk-ai`, stacked on #150: AI talk (`npcTalk.v1`, `src/sim/npcTalk.ts`), effects,
    `gossip` + `npc_talks` (migration 12). Mock-only; **needs recorded cases** (~6 calls, ~$0.012) when budget allows.

25. Enums for model-filled numbers — #156 (npcTalk notable/bond, judge scores).
26. 7b-3, The Forum writer — PR on `backend2/forum-writer` (on #156): `server/core/forum.ts`, `src/sim/forum.ts`,
    `forum.v1`, migration 13, `forum` message. Mock-only; recorded editions (~2 calls) when budget allows.

27. Bagel joins — #169 (merged). 28. Forum `v2` (no invented canon) + recorded editions — PR on `backend2/forum-cases`.
    npcTalk v2 + recorded cases wait for characters' chatter-rules.md.

**Shared re-record budget ($0.25/week, backend1 + backend2; both update this):**
- backend2: Bernardo 0.0049, Augie 0.0050, judge v2 0.0303 + 0.0051 + 0.0297, v3 0.0303, v3b 0.0296, Hank wellbeing
  0.0112 + 0.0109 + 0.0112 (#130) + 0.0120 (#130 + #136), test:talk 0.0032 (#130), Well-keeper live check 0.0067.
- backend1: Hank wellbeing 0.0125 + 0.0170, talk 0.0045 + 0.0038 (3b B).
- backend1 (their ledger): about $0.15 this week (#177 batch $0.082).
- backend2: earlier $0.2452; npcTalk v2 against final voices: $0.0159 + $0.0152 + $0.0154 (prompt tuned twice: median,
  then the two-sentence rule), catch-up $0.0007, Forum v3 editions $0.0026. backend2 total $0.2950.
- Simone wellbeing 0.0208 + talk 0.0046 (#176). backend2 total $0.3204.
- **Total about $0.47 of $1 (cap raised by Azia, 2026-12-16).**

**Waiting for the next re-record batch (the API key is at its limit; one announced run when it's back, cost quoted
to the PM first; PM, 2026-12-17):**
- **Newcomer wellbeing (§16.10, launch item):** Lune, Augie and Bernardo against the 85 wellbeing cases each, 255 calls.
  They talk from the first evening with no replay coverage of their own voices; the care path itself is shared code.
- **Augie's home wording:** "at the dark grove's north edge" in content/cast/augie.json `home`. It reaches the NPC-talk
  prompt, so it waits for this batch (#411 kept main's text); re-record the npc-talk replay case "news: augie and
  bernardo" with it.
- **The voice re-test:** test:voice re-recorded against the current voice files (PM).
- **Augie's banned words:** characters' branch `characters/augie-banned` (c91c170b, no PR yet) adds the shared generic
  banned words to augie.voice.json (banned + section 10) and voices/augie.voice.md. Voice text reaches prompts, so
  characters opens it with the home change when the batch is due.
- **J3, the writing buddy and the journal prompt (backend1, #437):** the buddy's turn context gains today's
  `journal.prompt` as an NPC-side line, so the dialogue prompt changes. Backend1 sends the exact prompt diff before the
  batch runs.
- **Group talk (#7, multiplayer.md §12):** new recordings, no old ones move: a talk case with two settlers, a judge
  case on a group turn, a wellbeing case in a group (the care reply stays private), and later the group farewell
  (PR B). The one-to-one prompt is unchanged.
- **Chat reactions (#8, multiplayer.md §12):** the new `overhear` decision prompt has no recordings yet. Planned:
  about 12 cases (small talk → ignore, name → approach, interest → mostly ignore, injection lines as records,
  juicy → eavesdrop for gossips) and 6 wellbeing-adjacent ones from characters' #482 (scene "overheard"). No
  existing recording moves.
- Add to this list anything else that changes a recorded prompt meanwhile; nothing that changes one merges before.

**Next:** deals B2 (npc v5 proposal rule + context lines, with backend1) in the one re-record batch; the deal
calibration set (tests/deals, 21–42 calls) is held on `backend2/deal-calibration` for that batch. Up: deals-gossip
(a broken deal raised once by the wronged NPC; NPC-to-NPC by gossip thresholds; migration 23). Merged today: #264
(deals B1 + injection corpus + CI junit), deals A1 #237, A2 #245, stalking #252, plants #231, embodiment #234.

**Mushrooms:** field guide #290/#291/#296, data #299, spot `at` #304, server wiring #306: all merged. Mycelium draft
#309 and mycelium v1 #319 merged: caps per patch, over-picking stress along links, flushes (season openings, hunts),
Hank's banked lines and one talk note a day (its recorded case is in backend1's v5 batch).

**Chess NPC errands:** #329 merged (migration 27): nearestFreeNpc, sendNpc, npcArrived, errandOf, releaseNpc,
and the shared walker wireErrandPose; bedside wins.

**Launch §7:** spend caps e2e #352 (Azia's key limits: prod $120/month, prod HARD_DAILY_USD $12, staging $35,
dev/eval $25); env audit `docs/design/drafts/env-audit.md` (11 gaps vs §19.8–19.9, 8 blockers, owners, order). v1-first:
bare spots `caps: 0` #357; cooking #359 (town fire only, per Azia; own-tent fire behind an off unlock for her later
story, decision own-fires); Hank walks to a new settler with the knife (`backend2/knife-visit`: errand kind
`visit`, migration 29, `KNIFE_VISIT`) #366 merged. Voice fixture #370. Welcome #386 (the most active NPC walks up at
30 s with characters' line; {place} only where a tent can go). forgetPlayerErrands #397 (for backend1's account delete).

**Town events:** engine #400 merged (migration 32; lantern evening → reading circle → river swim once Lune lives in
town; two players or it fizzles; keepsakes; swim-bend waits for visuals' wading beach). Arrivals #410 merged (Lune,
Augie, Bernardo one an evening; the cast's tents solid on the server). People layer PR 2 (`backend2/town-events-people`,
no AI): characters' words from content/cast/events/ for mentions, arrive/beat/leave bubbles, the song after Lune's
intro, dated keepsake notes, memories naming who came, fizzle lines and Lune's private hurt, Bernardo's Forum piece.
People layer #446 merged. First words (`backend2/first-words`): a newcomer's own pre-written line to each settler it
hasn't met, in its first 3 days, no AI (#449 merged). Arrival paths (`backend2/arrival-paths`): newcomers' walks in
planned at build time, stored with a colliders hash. Arrival paths #455 merged. Leg cache (`backend2/replan-incremental`): routes re-plan only the legs a changed collider
could reach, exactly equal to a full re-plan. Next: whisper
paraphrase/gossip with backend1. Later and on the re-record list when built: Lune's proposal, invitations, the steward,
the AI song. Deep signal (`backend2/deep-signal`): npcSay `deep` in test builds only, and mock judging for long turns, for
client's Hank slice.

**Mushroom windows (Azia):** #344 merged; was `backend2/fungi-windows`: time windows over clock marks, jellylamp `lit`, dusk
rockets `appears: dusk`, `caps` per spot to clients, 18+ age comments, lantern-giant label.

**Unreproduced flake (2026-12-16):** one test:unit failure in ~41 runs on the deals branches, output not kept. 35 reruns
(20 serial, 15 under 3x load) all passed; no real clock, unseeded randomness or near-timeout test found. CI now
uploads a JUnit report on failure (#264): if it recurs, the artifact names the test.

**Arrivals (Azia: Lune the first evening, Augie the second, Bernardo the third):** `backend2/arrivals`, no AI.
Dynamic residents (meta `arrived:<id>`), characters' scenes at the fire, memories, the Forum piece as written,
`townsfolk` message, Moss as `companion`, `frogHelp` with `after` gates. Next: the newcomer's first words to each
settler once #386 (pre-written opener line) is on main; npcTentColliders in refreshTents once props lands it.

**Blocked:** nothing.
**Found:** `tests/unit/openers.test.ts` fixed 5 ms wait fails now and then under load; PM passed it to backend1
(cause: it assumes Wren's turn holds the lease within 5 ms; fix: wait for an observable signal).

## Requests to other areas
- **visuals (task 10, shape confirmed 2026-12-16):** genes.json `"forms": { "newPerCopy", "visible": { common,
  uncommon, rare, veryRare } }`; presets `forms: [{ id, inheritance, rarity?, months?, sex? (0 female, 1 male),
  …look }]` + `dna.forbidForms`; one 1-based numbering over the whole list, append only; per individual `fm`, `sx`,
  `u`, `born`. `visibleForm(ind, forms)` (1-based index or 0) and `shownFormId` are exported from
  `src/sim/dnaForms.ts`, which has no Node imports.
  - Rules text for survival.md §16.4 (yours) when you get to it: "Colour forms: each species has a few colour forms
    from its Earth look-alikes' common mutations (docs/design/specs/creature-colour-forms.md). A form is one gene with two copies:
    recessive forms show with two copies, dominant with one; carriers look ordinary and pass them on. Each copy has
    a 1-in-500 chance to mutate per birth; species start with carriers so forms appear in the first week. Unique
    forms (one alive at a time) are never inherited; age and season forms follow the animal's age and the real
    season. Forms don't affect selection for now."
- **backend:** when the admin view shows the gene pool, each daily snapshot will also carry `forms` (visible count
  per form) and `alleles` (frequency per form) per species (task 10). Display only.
- **client (task 8):** chat: send `{ type: 'chat', text }`; every client gets `{ type: 'chat', fromId, fromName,
  mode: 'say', text, x, z }`, the sender too (use it as the echo). Put it in the log always; draw a bubble when
  (x, z) is within ~10 m of you (multiplayer.md §12). It's player text: render as text, never HTML. Whisper will be
  `mode: 'whisper'` later. Inventory: `{ type: 'inventory', capacity, items: [{ item, qty, madeAt? }] }`, whole,
  on join and after each change; item definitions are content (a JSON list of `ItemDef`, checked with
  `checkItems`), I've put examples in `tests/unit/fixtures/items.json`. `freshness(def, stack, now)` gives
  fresh/stale/rotten. Connect through `src/net/client.ts` whenever you're ready: chat works server-side now.
- **characters:** item words are yours (`docs/design/drafts/items-draft.md`); when you change them, tell me and I
  copy the JSON block into `content/items.json` (ids are mine: please don't rename one once it ships).
- **visuals / world:** search spots and gather nodes in `content/rules/scavenging.json` are ids by kind with no
  positions yet; when the world places them, add `at` (I'll add it to the schema) or send me positions.
- **owner of survival.md §16.2–16.5 (rules text, when you get to it):** "Hunger runs 0–100: it empties in about 7
  hours of play and at a tenth of that while you're away, so a full stomach lasts three days. While playing, 30
  minutes at nothing kills you (you become a ghost); time away never does: you come back near death. Your tent
  pantry feeds you while you're away, safe food first, then the most filling. Stale food is worth half and is
  riskier; rotten food can't be eaten. Searched spots refill after about six hours, and each day the whole world
  can turn up only 20 rare, 4 very rare and 1 legendary find. Numbers: SURVIVAL in src/sim/config.ts."
- **backend (tools/):** a survival pass in `tools/sim` (`test:sim`) calling `src/sim/survival.ts`, like the
  in-process fast-forward in `tests/unit/survival-ff.test.ts`, when you wire storage.
- **backend1 (agreed 2026-12-16):** storage, TownCore transactions, idempotency (stored results per msgId) and the
  `inventory` message (`which: 'bag' | 'pantry'`) on top of `src/sim/survival.ts`; store `PlayerSurvival` and
  `WorldSurvival` as JSON, `validatePlayer` on load, migrate on `version`. Chat isn't fed to NPC overhearing yet (§12): that's yours or a later task.
- **visuals: survival.md §16.4 is yours.** #44 added a "Creature DNA" paragraph there (my mistake: it should have
  come to you as text here). The PM is keeping it; please edit it as your own rather than writing a second one.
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
- **characters:** when creatures show their individual looks in game, the tent frog may want a help line about
  why no two puffhoppers look the same (npcs.md §5.9).
- **(in hand: backend1's #54)** `"test:voice": "tsx tests/voice/run.ts"` and `tests/voice` in tsconfig's `include`.
- **backend (P8):** append `judgeSection(npcId, recognition)` to each NPC's dialogue system prompt, parse with
  `DialogueTurn`, and compute the change with `friendshipDelta(judgement, rFor(npcId))`. `shared/cast.ts` `values`
  now duplicates r from `content/cast/friendship/recognition.json` (the single source): you may want to drop it
  from CastFile; for now the newt fixture uses `{ recognition, warmth }` so it still validates.
- **characters:** quote schema done (strict: ask before adding fields). npcs.md §5.3 says the judge weights live in
  `src/config.js`; they are in `src/sim/friendship.ts` (#36). Your §14.8a path and §16.11 requests are done.

## Requests to characters (npcs.md, arcs.md)
- npcs.md §5.3a and arcs.md §6.1: the "deep" and journal thresholds are `GATES.depth` (deep 3, journal 4 on a 0–7
  scale: recognition + continuity averaged over the last 5 judged turns, +1 for something personal). npcs.md §5.7:
  the paper starts at `GATES.forum.start` (60; conversations + 3 × gossip + 0.1 × Σ friendship). A one-line pointer
  in each would keep the docs honest.

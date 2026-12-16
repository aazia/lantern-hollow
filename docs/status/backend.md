# Backend status

**2026-12-16 (ghost):** bedside #240 + data #241 merged; #247 bedside wellbeing queued; record-missing #249 merged. Staging 9ab84822 smoke: tent, knife, opener fine; first-night sleep finding (PM: sleep under the stars). **Ghost PR B #257: ready** (after deals' 20; e2e blocked by GitHub billing). PR C waits for Azia.
**2026-12-16 (bedside):** reports #226 queued (4003 on ban). **Near death PR A, the bedside scene: PR open** (migration 19; visitor by bond or caring, scene note in the turn, fed after 3 turns or on closing, weak 10 min). PR B (ghost) next; PR C (final death) waits for Azia's ★ answers.
**2026-12-16 (reports):** creatures #223 queued. **Reports to the wishing well: PR open** (migration 18; only about someone you were near this week, 3 a week, private, public-chat snapshot with wellbeing hidden, Azia's dismiss/warn/ban at /admin/reports; 7-day chat purge). Three [DEFAULT, Azia to confirm] items in the decision file. Next: switch plantsFor to backend2's plants, then near death.
**2026-12-17 (creatures):** tents #198/#200, movement #201 merged; routes #205 queued. **Creatures + hunt on the server: PR open** (migration 17, visuals' spawns.json, hunt within 2.5 m, light selection tested; default plants until backend2's). Next: reports (wishing well), then near death.
**2026-12-17 (later):** survival #184 merged; preview redeployed (knife slice works). Rabbit/hay-room fix #196 open. **Tents + sleep: PR open** (migration 16; claims stand at dawn, sleep to log off, put to bed on close, pantry at the tent). Next: wire #197 (terrain + colliders) into movement, routes and tent spots; then creatures + hunt.
**2026-12-17:** survival on the server (bags, hunger, eat, Hank's welcome knife with a wellbeing guard): PR open, migration 15. #177 (npc v4 + Hank/Bagel re-record) green; #183 re-record next.
**2026-12-16:** 3b A (#146) merged; **B+C (#153) in the merge queue** (judge, friendship, closeness, quotes, guidance, banned phrases; Hank re-recorded). **Relationship values never shown (#161): PR open** (tells in the turn, ramps, cooled states, never-sent test, /admin/relationships, migration 14). Next: bags + eat + knife gift.
**P8, the NPC conversation core** (plan approved by Azia; Hank first). One PR per step:
(1) cast schemas #54 merged; (2) memory #56 merged; **(3a) NPC registry, Hank replaces the Lamplighter: PR open,
needs-human** (prompt npc v1 built from his cast + voice files; wellbeing re-recorded on it: 12/12, 0/50 false
alarms); (3b) judge + friendship + episodes/notes into the turn, quotes, guidance, banned phrases, openers flake;
(3c) /admin/npc/:id, test:judge / test:injection runners, continuity test; (4) the rest of the cast as their files
land (Simone next; Bagel's light dialectic is prompt lines only, no Hegel engine in v1: Azia).
**Step 4 notes from characters:** Bagel, Bernardo, Lune and Augie's Town Hall spots are a placeholder at (-26.7, 110)
until the hall is placed. Lune's gossip disposition 'gossip' shares news, never secrets. Augie's not-yet-invented
words (camera, film…) are a voice section, not banned words: enforce them against world.inventions.
**First milestone (Azia): the Hank slice** (arrival, tent, knife, one hunt, one meal, one deep talk). After 3b, in
order: bags/eat/knife → tents/sleep → creatures on the server + hunt; then the rest of the cast. After the slice:
wishing-well player reports (server side) and an admin odd-behaviour panel.
**Creature snapshot (agreed by all):** `snap` gets `serverTime` and `creatures:
[{id: species:indId, species, motion {x, z, alt, rotY, tx, tz, t0, t1}, mode idle|wander|graze|flee|stalk|sleep,
dna? {seed, g, q?, born, fm?, sx?, u?} on first sight}]` within ~60 m; reliable `gone [{id, why: hunted|left|died}]` and
`species {id, base, genome, drift}`; client `hunt {creatureId}`. Genomes content/creatures/*.json; spawns
content/world/spawns.json `{species: [{x, z, r, time?, alt?}]}` (visuals, later; stub in tests); backend2's
src/sim/creatures.ts spawnNear/stepCreatures + CREATURES config (10/player, 60 m); modeClips per plan (visuals); count per player is
backend2's default, in config; visuals gates its spawners on `G.serverCreatures`.
**Tents (after bags):** the server reads claimRadius and the shape footprints from visuals' content/rules/tents.json
(visuals' file, on visuals-tent until Azia OKs it); I validate it with a zod schema, and nothing is copied into config.
**Queued after 3b:** server-side bags (PM approved the split): backend2 writes the item rules as pure src/sim code; I store the
bags and send `inventory` on welcome and every change (client's #89 reads it). Seam agreed: backend2's src/sim/survival.ts
(branch backend2/survival-sim): pure apply/tick/returnFromAway/validatePlayer on PlayerSurvival + WorldSurvival JSON;
rng seeded `${playerId}:${msgId}`; I store applied msgIds + results for idempotency; `inventory` gets `which`.
**Parked:** Well-keeper section retrieval. Worktree move to ../lantern-hollow-backend at a natural break.
P5 accounts is unblocked: host at lantern.aziiia.com (Azia, via PM, 2026-12-16; zone aziiia.com is active on her
account). Plan P5/staging around it; no production deploy without her click.
**Needs from Azia:** review of 3a's prompt (npc v1) and the sample transcript in the PR.

## Requests to other areas
- **characters: thank you for Hank (#69).** For the next NPCs, the same files. Optional now: `goals` (up to 5,
  `{text, why}`) in a cast file gives an NPC its own starting goals. Earlier note, still true: The
  shape is shared/cast.ts (strict: ask me before adding fields); tests/unit/fixtures/cast/wick.* is a made-up
  example. The voice file keeps your bible's prose as `sections` (title + text, your order and words), plus the bits
  code uses: 8–16 `examples` with a mood, `awakening` lines per stage, `banned` words, `runaway` lines (AI down) and
  only ticked `foundLines`. The cast file includes `values` (the §5.3 weights) and `recognisedBy`: one or two
  sentences, in plain words, on what being understood looks like to him (for the judge, §5.3 recognition).
  `npm run test:unit` checks every file you add. The others follow the same way after Hank.
- **backend2:** please keep each judge score's description next to `JUDGE_SCORES` in shared/judge.ts, so the
  dialogue prompt is built from it and your rework flows in with no edits on my side.
- **visuals: P2 is ready for review; once it merges, client edits are open again.** What changed for you:
  - index.html is markup only; the game is in `src/` (Vite). `npm run dev` = Vite on :5178; `tools/server.mjs`
    builds first and serves `dist/`, so `tools/shot.mjs`, `tools/perf.mjs` and tests/e2e work at `/index.html?shot`.
  - You own **src/world/** (terrain.ts has the seeded `R()`: the order of random calls is the world, keep it),
    **src/render/** (renderer, post, materials, textures, lights, quality) and **src/art/** (unchanged JS, typed in
    `src/types/painted.d.ts`). reef.ts is still ~1000 lines (left whole on purpose; split it when you next work on it).
  - Look values (fog, exposure, bloom, bloom threshold, god rays) are in `src/config.ts` (client session's file) and
    the backquote panel. To prove a refactor changes nothing: `node tests/visual/p2/compare.mjs`.
- **characters:** docs/design/npcs.md §5.3 says friendship thresholds live in `src/config.js`; they live in
  `src/sim/config.ts` (server side). Could you update that line?
- **client session (P4):** yours now: src/player/, src/ui/, src/npc/, src/audio/, src/main.ts, src/config.ts. Left
  as found (design changes, not restructuring): pointer lock and mouse-look (CLAUDE.md §3 says never), WASD + Space
  jump instead of arrows and double-tap, goblin houses, Earth dolphins, touch joystick, and the canvas catching
  clicks meant for the Quality button (real clicks miss it).
- **visuals (earlier):** one-time exception (PM + Azia): I edited your `tests/unit/creatures.test.ts` for types and
  formatting only, same assertions. Types live in `tests/unit/creatures-js.d.ts`; drop it when the JS becomes TS.

## Six-NPC monthly AI estimate (against the $100 cap) — estimate only
Prices: Haiku 5.5 $0.10/$0.50 per M in/out (×5 over 100k input), Opus 5.5 $4/$20, Sonnet 5.5 $2/$10. Measured today:
a Haiku dialogue turn ≈ $0.001 (≈6k in incl. voice bible, ≈300 out); Well-keeper chat 0.1¢/msg, Opus prompt ≈ $0.75.
| Line | Assumption (typical: 5 players, 1 h/day; heavy: 12 players, 2 h/day) | Typical | Heavy |
|---|---|---|---|
| Player dialogue (6 NPCs) + friendship judge | 40 turns/player/day, judge = 1 more call | $12 | $45 |
| NPC–NPC talk | ~1/h online + 3 overnight ≈ 9/day, 1 call each | $0.5 | $1 |
| Chronicle | 1 edition/day, ~15k in | $0.1 | $0.2 |
| Plans + reflections + thoughts | 6 NPCs × 2 calls/day; thoughts ride on dialogue | $0.7 | $0.7 |
| Simone's weekly story | Sonnet, 1/week | $0.4 | $0.4 |
| Lune: songs + expeditions | ~3 songs/week; ~4 expeditions/mo × ~10 narration calls | $0.3 | $0.6 |
| Augie: shadow plays, scripts, notes | ~2 shows/week × ~20 calls; script-doctor notes | $0.4 | $1 |
| Well-keeper | ~10 sessions + ~8 Opus prompts/mo (own $15 line) | $7 | $15 |
| **Total** | | **≈ $21** | **≈ $64** |
**Knobs that keep it under $100** (`src/sim/config.ts` unless noted): `budget.townDailyUsd` ($4/day hard ceiling ≈
$120/mo minus carry-forward cap), `budget.playerHourlyUsd` ($0.50), `budget.npcDailyUsd` ($1.50), `budget.adminMonthUsd`
($15), `budget.degradeBelow` (protects live talk), `models.*` (Haiku everywhere but Simone's story and Opus prompts),
`ai.effort.*` and `ai.maxOutputTokens.*`, opener `cooldownMs`/sociability (`src/sim/openers.ts`), and the NPC–NPC
rate (config when built). Biggest lever: player dialogue; first cut is the judge (score on every 2nd turn).

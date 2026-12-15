# Backend status

**Done: P2 client restructure** (branch backend/p2-restructure, PR for Azia): the client is TypeScript strict in the
§7 folders, Vite build, three.js from npm, `src/config.ts` + backquote tuning panel, client-e2e in CI. Screenshots
(6 poses × 2 qualities) and the input trace are identical to the pre-P2 baseline. PR #6 (private docs out of the
bundle; `.claude/` ignored) green. PR #31 (server-e2e flake: a test left two tabs open and the Lamplighter opened a
conversation with one, so later talk got npc_busy) green.
**Incident, fixed in PR #35:** my local net-e2e runs read the real GitHub token from .dev.vars and filed 25 test issues
(#7–#32). Now only a live game files (LLM_MODE=live + token + Azia's click), once per prompt sha256; tests blank the token.
**P2 CI:** client-e2e timed out on SwiftShader; tests now draw only the last stepped frame (8/8 in under 2 min).
**Next:** section-retrieval plan for the Well-keeper with Azia (plan mode); move this worktree to
../lantern-hollow-backend; webhook trigger; requests (visuals' scripts, population tiers, §16.11, judge fields); P5.
**Needs from Azia:** merge PR #35 first, then #6 and P2 (#33). [Azia] Well-keeper $15/mo; sociability 0.6; busy wrap-up after 2
exchanges; petition caps.

## Requests to other areas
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

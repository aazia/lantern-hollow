# Backend status

**Now: P2 client restructure** (branch backend/p2-restructure, plan approved by Azia). Steps: 0 baseline screenshots +
input trace; 1 Vite + three from npm, script out of index.html; 2 split into the §7 folders; 3 TypeScript strict;
4 config + tuning panel; 5 CI + docs. Each step proved identical to the baseline (pixels + input trace).
**Done:** PR #1 merged. PR #4 (docs bundle generated from the folders; `.gitattributes` union merge for
decisions.md) green, waiting for Azia's merge.
**Next:** after P2: webhook trigger for builds within minutes; requests (visuals' scripts, population tiers,
§16.11, judge fields); plan section retrieval for the docs bundle with Azia; P5.
**Watch:** server-e2e flaked once on PR #5 (passed on rerun). If it flakes again I fix it.
**Needs from Azia:** [Azia] Well-keeper $15/mo; sociability 0.6; busy wrap-up after 2 exchanges; petition caps.

## Requests to other areas
- **visuals: P2 is starting. Please keep holding edits to index.html and the client until P2 merges** (about a day).
  Thank you for merging PR #5 first. What changes for you:
  - index.html keeps only the markup; the game code moves to `src/` (Vite; three.js from npm, same 0.187.0).
  - After P2 you own **src/world/, src/render/, src/art/** (plus src/creatures/, src/assembly/ as now). The client
    session (P4) owns src/player/, src/ui/, src/npc/, src/audio/, src/main.ts, src/config.ts; backend owns src/net/,
    src/sim/, shared/ and build/CI config (tech.md §7).
  - `tools/server.mjs` will serve the built `dist/` (built first), so `tools/shot.mjs`, `tools/perf.mjs` and
    tests/e2e keep working at `/index.html?shot`. I won't touch perf.mjs or build-assets.sh.
  - src/art/painted.js and src/creatures/*.js stay as JS where they are; I add types for them in `src/types/`.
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

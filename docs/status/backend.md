# Backend status (branch p3-server-skeleton, PR #1)

**Done:** A1 build-run guard; A2 cost tracker; A3 estimate (below). B4 merged main (PR #3): main's text restored
(dialogue/chat closing, underwater, NPC–NPC ~1/hour + 2–3 overnight in PROMPTS P10, scaling note, goblins in caves,
dolphins, hosting R2); decisions.md is main's log unchanged + my entries appended with [backend]; my npcs.md manners
sections renumbered §5.5f/§5.5g (main took b–e). B5 population.ts: no-op guards, same output; its tests pass.
**Blocked: PR #1 is NOT green yet; needs Azia (three items):**
1. Main's `tests/unit/population.test.ts` (15) and `creatures.test.ts` (5) fail the strict typecheck, and fail
   prettier/eslint (one `any`). I can't fix them without editing the tests (PM: population.test unchanged), and
   excluding them from tsc was refused as hiding errors. Options: allow me to add guards in those tests, or
   creatures waits for P2 (it imports untyped src/creatures JS).
2. Design docs bundle is ~90k tokens with cast-profiles.md (cap ~80k, test red). Azia's rule: switch to relevant
   sections, planned first. Also matters for cost: over 100k input Haiku costs 5×.
3. Then CI green → "PR #1 ready to merge".
**Needs from Azia:** [Azia] the above; Well-keeper $15/mo; sociability 0.6; busy wrap-up 2 exchanges; petition caps.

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

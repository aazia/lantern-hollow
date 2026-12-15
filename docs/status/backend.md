# Backend status (branch p3-server-skeleton, PR #1)

**PR #1 ready to merge** (once CI is green on the last push; Azia merges it).
**Done:** A1 build-run guard; A2 cost tracker; A3 estimate (below). B4 merged main (PR #3), main's text restored,
decisions.md = main's log + my [backend] entries appended; my npcs.md sections are §5.5f/§5.5g. B5 population.ts
guards (same output). Main's two unit tests typed (types/format only). cast-profiles.md out of the docs bundle
(now under the ~80k cap). All green: typecheck, lint, format, unit 124, server 8, sim 10/10.
**Next (after the merge, plan mode each):** webhook trigger for builds within minutes; plan section retrieval for
the docs bundle with Azia; P2 restructure; requests (visuals' scripts, population tiers, §16.11, judge fields); P5.
**Blocked:** issue #2 builds once PR #1 is on main.
**Needs from Azia:** [Azia] Well-keeper $15/mo; sociability 0.6; busy wrap-up after 2 exchanges; petition caps.

## Requests to other areas
- **visuals:** one-time exception (PM + Azia): I edited your `tests/unit/creatures.test.ts` for types and
  formatting only (Prettier, `!` on two map lookups, `as any` → a typed cast), same assertions, all pass. Types for
  `src/creatures/*.js` as the test uses them live in `tests/unit/creatures-js.d.ts`; drop it when P2 converts them.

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

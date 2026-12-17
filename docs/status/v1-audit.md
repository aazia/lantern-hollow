# v1 gap audit (backend2, 2026-12-17, against main)

CLAUDE.md §0 (the v1 list) and docs/LAUNCH-PLAN.md (§5 stage B, §7 checklist), item by item. **Done**: built and
tested on main. **Partial**: built, with a named piece missing. **Missing**: not on main (an open PR is named where
there is one). **🔑** needs the Anthropic key (blocked until it is raised or 1 January) for recording, re-recording
or a live run. Server and sim items were checked in depth; client and art items only quickly, from code and the
team's status files.

## CLAUDE.md §0, the v1 list

| Item | State | Where | What's missing |
|---|---|---|---|
| Graphics pass, controls, A-key actions, inventory, tuning panel | Done (quick look) | src/ui/, docs/status/client.md, visuals.md | Visuals' queue waits on CI (#422, #326, #327, #451, #353). |
| Cloudflare server | Partial | server/, wrangler.toml | Staging only: `[env.production]` isn't defined yet (LAUNCH-PLAN P15). |
| Login with invite codes | **Missing** (codes) | server/identity.ts (Access JWT); accounts.md §17 | Access login works, but no invite codes exist: any email that passes Access gets an account on first connect (town-core `INSERT INTO players`). It's safe only if the Access policy is an email allowlist. |
| Sign-up and settler creation | Done | src/ui/creation/, src/ui/firstSettler.ts, players.settler | The adults step stands in for accounts.md step 4 until invite and notice screens exist. |
| Arrival onboarding, tent claiming, sleeping to log off | Done | server/core/camps.ts, src/sim/welcome.ts, tents.ts | |
| The 6 AI NPCs: memory, continuity, friendship (insight and warmth), voice bibles, quotes, gossip dispositions | Partial 🔑 | src/sim/cast.ts, server/core/memory.ts, dialogue.ts, content/cast/, docs/design/voices/ | All six are built and talk. Lune, Augie and Bernardo have **no recorded wellbeing, judge or voice coverage**: the founders-only fixtures replay. On the re-record list (docs/status/backend2.md), along with characters' voice-canon (8 re-records), Augie's home and banned words, and J3. |
| NPC–NPC conversations and The Forum | Done | server/core/npc-talk.ts, forum.ts, director.ts | Some recorded npc-talk cases already include newcomers (e.g. "news: augie and bernardo"); I didn't audit coverage pair by pair. |
| Survival: hunger online and offline, gathering, scavenging, eating, the knife, creatures, hunting, spoilage | Done | server/core/survival-store.ts, wildlife.ts, content/creatures/ (12 species) | |
| Survival: **gardening** | **Missing** | content/rules/plants.json holds only wild forage for creatures | No player action to plant or sow, nothing grows for the player, and no harvest from a garden (CLAUDE.md §3: "plant a seed or mushroom" under A). |
| Creature DNA: genes, inheritance, mutation, selection, drift into varieties | Done | src/sim/dna.ts, population.ts, server/core/wildlife.ts | |
| Simple deals: trade, lend/return, one promise with a due date, trust, consequences | Done | src/sim/deals.ts, server/core/deals-store.ts | |
| Multiplayer: chat, proximity bubbles, whisper | Done | town-core `chat`, src/ui/chat.ts | |
| Multiplayer: NPCs overhearing whispers | Partial | town-core `overheardWhisper` (backend1) | Backend2's paraphrase-only gossip of whispers and a test that the Forum excludes them: waiting on backend1's hand-off. |
| Multiplayer: **overhearing (approach and eavesdrop)** | **Missing** 🔑 | multiplayer.md §12 "NPCs overhear and react" | NPCs don't react to player chat at all: no keyword pre-pass, no `ignore/approach/eavesdrop` decision call, no hiding or caught scene, no gossip from it. It needs a new prompt and a recording. |
| Multiplayer: **group conversations** | **Missing** 🔑 | conversation.ts holds one `busy_with` player | Two players can't talk with one NPC together: the second gets `npc_busy`. Needs a turn shape for several players (scored per player) and recordings. |
| NPCs with their own lives (light): goals, morning plan, thoughts, evening reflection, manners | Done | server/core/mind.ts, src/sim/repeats.ts | |
| The director | Done | src/sim/director.ts, server/core/director.ts | |
| The v1 town project: lantern evening, reading circle, river swim | Partial | src/sim/town-events.ts, server/core/town-events.ts, content/cast/events/ | The engine and people layer are built, with no AI. The swim waits for visuals' `swim-bend` place. Lune's proposal, invitations, the steward and the AI song are later (🔑). |
| Ambient chatter when the AI budget is tight | Done | server/core/npc-talk.ts (ambient), content/cast/ambient/ | All 15 pairs of the six have a bank. |
| Report a player | Done | server/core/reports.ts, src/ui/report.ts | |
| The Hank slice | Done | tests/game-e2e/hank-slice.spec.ts; npcSay `deep` in test builds (#462) | The slice passes on the mock server. A live run is 🔑. |
| Journal and writing buddy | Partial | server/core/journal.ts (J1, migration 33) | J3 (the buddy's daily prompt in talk) is #437, on the re-record list (🔑). |
| Near death, bedside, ghost and embodiment, final death, memorial tree | Done | server/core/bedside.ts, ghosts.ts, migrations 19, 21, 24, 26; src/ui/ghost.ts | |
| Security (§15) | Done (🔑 to re-run live) | tests/injection, security.md | 16/16 replay. |
| Wellbeing (§16.10) | Partial 🔑 | server/core/alerts.ts, tests/wellbeing | Replay covers the founders only (see the 6 NPCs row). |
| Budgets | Done | server/llm/llm.ts (budgets, HARD_DAILY_USD) | |
| Backups | Partial | server/core/backup.ts, docs/runbook.md | Code, restore and runbook exist. The staging R2 bucket is commented out ("once R2 is enabled"), so daily backups may not be running anywhere yet, and no restore has been tested on a deployed world. |
| Admin view basics | Done | server/admin.ts | Ops alerts are #444/#459 (open). |
| Late game prep: creatures from a parametric generator; items, currency, structures and weather as data | Partial (quick look) | content/creatures/, content/items.json | There's no data file for currency, structures or weather. |
| Late game prep: **effect primitives with validators; world snapshots and undo** | **Missing** | none | Backups give whole-world snapshots and restore, but there are no effect primitives and no per-change undo. Needed before NPCs reshape the world (§14.13), so not a launch blocker. |

## LAUNCH-PLAN §5 stage B (only what the table above doesn't cover)

| Step | State | Notes |
|---|---|---|
| 5 Controls, A-key, inventory, cursor | Done (quick look) | client.md |
| 6 Sign-up and onboarding | Partial | Invite codes missing (above); the second NPC is the welcome (done). |
| 7a Hegel engine export | Done as decided | Azia: no Hegel engine in v1, Bagel's light dialectic is prompt lines only. server/library.ts is a stub. |
| 7a2, 7b, 8–12 | See the table above | |

## LAUNCH-PLAN §7, the launch checklist

| Item | State | Notes |
|---|---|---|
| Domain bought and connected; Access login; invite codes per friend; admin is Azia only | **Missing** | No domain yet (Azia buys one via Cloudflare Registrar before Access for real players). Invite codes are missing. Admin by verified identity: done. |
| API key as a secret; Console spend limit; in-game budgets | Partial 🔑 | Budgets are done. The key is at its limit until Azia raises it. |
| Staging and production separate; approval-gated deploys; pre-deploy backups; rollback tested | **Missing** (production) | Only `[env.staging]` exists in wrangler.toml. |
| Daily backups running, and a restore actually tested | Partial | See Backups above. |
| Error logging and alerts (spend near cap, world stopped ticking, injection hit) | Partial | #444 and #459 are open. Today only wellbeing alerts reach Azia. |
| test:e2e, judge, voice, injection, wellbeing, sim all green | Partial 🔑 | All pass locally on replay and mock. test:voice needs the key, and GitHub CI is blocked by billing. |
| Load test with 12 simulated clients, then a real evening with 4–8 friends | **Missing** | No load-test tool or report in the repo. The net-e2e suite runs 2–4 tabs. |
| Privacy note on first login | Done | src/ui/notices.ts; ⚙ → Privacy and data |
| 18+ notice | Done | src/ui/notices.ts, migration 25 |
| Performance budget on a MacBook Air (High) and an older laptop (Low) | Unknown (quick look) | tools/perf.mjs and fps.mjs exist. I found no recorded result on the two machines. |
| CREDITS.md complete | Unknown (quick look) | CREDITS.md exists and is updated per asset PR. |
| CI green on main; runbook; security review by Azia | Partial | CI is blocked by GitHub billing. docs/runbook.md covers backups only so far. The security review is Azia's. |
| "Beta" label and an in-game bug report | Done | src/ui/bug.ts (#375 open for reports reaching the server) |

## Top 10 gaps by launch risk

1. **Invite codes:** anyone who passes Access gets an account. Fine only with an Access allowlist; otherwise strangers can join an 18+ world with AI costs. (Server and client, small.)
2. **No production environment or deploy path:** no `[env.production]`, no approval-gated deploy, no rollback tested. (Ops.)
3. **Newcomers have no recorded safety coverage (🔑):** Lune, Augie and Bernardo talk without wellbeing, judge or voice replays. The re-record batch must run before launch.
4. **Backups not proven:** R2 is not bound for staging, and no restore has been tested on a deployed world.
5. **Ops alerts:** spend near cap, a stalled world and injection hits don't reach Azia yet (#444/#459 open).
6. **No load test:** there's no 12-client test, and the Durable Object's tick costs are only measured in unit tests.
7. **Group conversations missing (🔑):** two friends at one NPC is the common case on a 4–8 friend evening; today the second gets "busy".
8. **NPCs don't react to player chat (🔑):** the approach and eavesdrop half of "overhearing" is unbuilt. It's a large part of "the town visibly alive".
9. **Gardening missing:** in §0 and the A-key list, and food beyond hunting and foraging depends on it.
10. **CI blocked and the voice test unrun (🔑):** main's real check is GitHub CI, and test:voice needs the key.

Not blocking launch, but noted: effect primitives and undo (§14.13 prep); the swim-bend place; events' AI-shaped parts; currency, structures and weather as data; the paraphrase-only gossip of overheard whispers.

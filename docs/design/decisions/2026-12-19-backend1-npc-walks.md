---
date: 2026-12-19
session: backend1
topic: NPC talk sticks to what the game has, and agreeing to walk together makes the NPC follow or lead (Azia; §15)
files: [src/sim/in-game.ts, src/sim/prompts/npc.v4.ts, server/core/town-core.ts, server/core/dialogue.ts]
---
- Dialogue prompt v5: a trusted note of what can be done (built from src/sim/features.ts); nothing else is offered.
- The reply may carry `go`: lead (to one of a closed list of places), follow, or stop. Only the model's reply can; it is
  ignored on a flagged turn, a turn that may state an intent, a care turn, or when the NPC is busy.
- A walk ends when the settler is 25 m behind, after 3 minutes, or 30 s after arriving. [DEFAULT]

**20 Dec:** the first re-record showed Hank still teaching hunting, because his sheet says it is his job. The note now
says it overrides the sheet, for every cast member: a switched-off trade is theirs alone, never taught, suggested or
tipped. `npm run test:talk -- --check` fails on hunting, cooking or trade advice (`adviceOnWhatIsOff`).

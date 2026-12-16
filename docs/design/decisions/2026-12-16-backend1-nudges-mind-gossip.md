---
date: 2026-12-16
session: backend1
topic: Silence nudges, what's on an NPC's mind, and per-NPC gossip thresholds (Azia's answers 1–3)
files: [shared/cast.ts, src/sim/conversation.ts, src/sim/mind.ts, src/sim/gossip.ts, src/sim/npcTurn.ts, src/sim/config.ts, server/core/town-core.ts, server/core/conversation.ts, server/core/dialogue.ts, server/migrations/0022_nudges_mind.ts, content/cast/*.json]
---
- **Silence nudges (Azia):** conversations still end after 3 minutes of real silence. Before that, after **75 s** of
  silence the NPC says a line from its cast `nudges.first`; after another 75 s, one from `nudges.second`. At most two
  a talk, said as written (characters' bank, no AI, no cost). They don't reset the idle clock. None after a care
  turn (§16.10), during the bedside scene, or within 3 minutes of using a deal (a card may be open). Only NPCs with a
  bank nudge (Hank now). [DEFAULT timings]
- **On their mind (Azia):** each NPC has up to 2 `onMind` items `{text, why}` (characters'). Code picks one a day
  per NPC (seeded by the New York day) among those this settler hasn't heard. It reaches the turn as trusted cast text
  with "bring it up once, when there's a natural opening"; the reply's `raisedMind: true` records it in
  `npc_mind_heard`, so it's never offered to that settler again. `why` is context, never said outright.
- **Gossip thresholds (Azia):** per NPC `gossip.shareAt` (default 20 for gossips) plus `gossip.subjects` deltas (an
  NPC id, "players" or "self"); the threshold is max(0, shareAt + delta). A discreet or disdainful NPC passes nothing on
  without an explicit shareAt. [DEFAULT] News is the untainted rumour log from NPC–NPC talks (newest 3, under 3 days),
  passed as records; every NPC a rumour is about must pass the teller's threshold.
- **Not live yet:** the mind and news blocks change the dialogue turn's text, which would make every recorded talk
  stale. They sit behind `TURN_EXTRAS.enabled = false` until the v5 prompt PR turns them on and re-records once.
- **Dreams:** schema for content/cast/dreams/<npc>.json (`{npc, about, dreams ≤300 chars}`), for Simone's bank.
- Migration 22.

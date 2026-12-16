---
date: 2026-12-16
session: client
topic: NPC errands drawn from the server's walker
files: [src/npc/townsfolk.ts]
---
- **An NPC on an errand** (backend2's `NpcState.errand`, chess) is placed by the same `wireErrandPose` the server
  uses, from its start time on the server's clock: walking the path, sitting at the seat facing the board, walking
  home. No second walker on the client.
- **It never plays "talk" on an errand** (the route is paused, not talking). Seated shows idle until visuals has a
  sit clip.

---
date: 2026-12-16
session: client
topic: The game draws NPCs along the server's paths round trees
files: [src/npc/townsfolk.ts]
---
- The game's prediction of where a walking NPC is passes the server's `legs` (backend1's #205) to `routinePose`, so
  NPCs walk round trees and big mushrooms exactly as the server moves them, instead of a straight line that cut
  through them.

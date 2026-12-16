---
date: 2026-12-16
session: client
topic: The pink river dolphins are gone
files: [src/world/riverLife.ts, src/world/reef.ts, src/npc/tag.ts, src/main.ts, index.html]
---
- Azia removed the pink river dolphins (boto) from the game, via the PM. This replaces the 2026-12-15 note that they
  stay until a redesign.
- Removed: the river dolphins (mesh, surfacing, splashes, the look-at card), the reef's dolphins (and their click
  sounds), and the intro card's mentions. The reef's Earth fish stay for now.
- **Nothing else moved.** The river dolphins drew five numbers from the world's seeded stream at build time. The code
  still draws them, so fauna, lights and everything after are placed exactly as before. The layout golden changed
  only in the land meshes (24 hidden dolphin meshes fewer). With hidden things set aside, the visible meshes hash
  identically before and after.

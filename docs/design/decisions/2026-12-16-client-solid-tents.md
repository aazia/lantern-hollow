---
date: 2026-12-16
session: client
topic: Solid tents, shared by the game and the server
files: [src/core/tents.ts, src/player/camps.ts]
---
- **A standing tent is solid for everyone, its owner included; only ghosts pass** (Azia, the PM). Claims waiting for
  dawn aren't solid.
- **One box per tent, over the back 80% of its depth** (visuals' suggestion, the PM). The front strip, the doorway,
  stays open. Sizes come from visuals' content/rules/tents.json (`collide.half`, door at +z) times the tent's
  scale. The box is turned by `doorToRiver`, as the game draws it, and runs from the ground to the roof.
- **Shared, pure, in src/core/tents.ts:** `tentColliders`, `doorPose` (where you wake: just outside the box's front,
  facing out) and `bedPose` (the sleep spot, turned with the tent). The server uses the same functions (backend1),
  so the two always agree. `doorToRiver` moved here from src/player/camps.ts, which re-exports it.
- **Order:** this PR (on GitHub CI, the server shares it), then backend1's server PR (waking at the door, tents in
  the movement check, NPC routes round tents), then the game's movement (the boxes from `camps`, none for a ghost).

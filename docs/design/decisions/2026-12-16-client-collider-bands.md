---
date: 2026-12-16
session: client
topic: Colliders with a height band (bridge rails, the canopy walk)
files: [src/core/collide.ts, shared/colliders.ts]
---
- **A collider may carry a height band** (`y0`, `y1`, either end open). It stops only bodies whose feet are inside
  the band. A bridge's rails keep you on the deck, but someone swimming in the river beneath passes under them.
  Later, the canopy walkway's edge rails won't put invisible walls on the forest floor below.
- **`pushOut` takes the body's feet height when it has one.** The game's movement passes it. A body with no height
  (and every check that doesn't give one: tent spots, NPC routes) still treats every collider as a wall, as before.
- **Unbanded colliders behave exactly as before**, in the same float order, so the movement golden is unchanged.
- **The server's movement check must pass the player's y before any banded collider reaches the world**, or it
  would push swimmers back under every bridge (the PM). Backend1 does that next, and visuals' bridges wait for it.
- In data: `content/world/colliders.json` entries may add `y0`/`y1` (shared/colliders.ts validates them). The game's
  own list takes `[x, z, r, y0, y1]` as well as `[x, z, r]`.

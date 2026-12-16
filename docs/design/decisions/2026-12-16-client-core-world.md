---
date: 2026-12-16
session: client
topic: Architecture step 2, the ground as a pure shared module
files: [src/core/terrain.ts, src/core/collide.ts, content/world/colliders.json, tools/world/colliders.mjs]
---
- **`src/core/terrain.ts`:** `heightAt`, `riverX`/`riverW`, `isWater`, `bankDistance`, the clearings, and `WATER_Y`
  / `Z_MAX` / `CORRIDOR`, moved verbatim from src/world/terrain.ts (which re-exports them). It's pure: no three.js,
  no DOM, no randomness, so the server (Workers) computes the same ground. A unit test enforces it.
- **`src/core/collide.ts`:** colliders as data (`circle` | `box`) and pure functions: `pushOut` (the game's own
  collision, bit for bit), `slide`, `blocked`, `collidersNear`, `isOpen`, `nearestOpen` (for spawning creatures and
  checking tent spots).
- **The world's colliders** are `content/world/colliders.json`, generated from the built world by
  `node tools/world/colliders.mjs`. A test fails if the game and the file ever differ, so after visuals move
  anything solid, the tool is run again in the same PR.
- **Later (for an engine port):** placement itself becomes data, with the builders reading positions instead of
  drawing them from the seeded stream, and the file stops being generated.
- **No behaviour change:** the movement golden and the layout fingerprint are unchanged.
- **Paths:** the world has none yet (the village ground is only tinted). The clearings are where nobody may camp.

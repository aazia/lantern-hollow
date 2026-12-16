---
date: 2026-12-17
session: client
topic: The reef is built from its own seeded stream
files: [src/player/dive.ts, src/world/terrain.ts]
---
- The reef is built on your first dive. It used to draw from the world's running random stream, so its layout
  depended on everything that had happened before you dived and differed every session (found in architecture
  step 1).
- It now builds from its own seed (`REEF_SEED`, src/player/dive.ts) via `withSeed` in src/world/terrain.ts, which
  runs a build on its own seed and puts the world's stream back. The reef is now the same reef for everyone, every
  time, and building it no longer shifts what the land draws next.
- The reef's layout is now pinned by a golden (tests/e2e/golden/reef.json), taken as built, before the fish start
  swimming. The land is unchanged.

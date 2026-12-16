---
date: 2026-12-16
session: client
topic: Architecture step 1, safety tests before moving game logic into src/core/
files: [tests/e2e/layout.spec.mjs, tests/e2e/movetrace.spec.mjs, tests/e2e/golden/, src/debug/layout.ts]
---
Azia approved separating game logic (a pure core) from rendering (an adapter), done in small PRs. The client's core
folder is `src/core/` (no three.js, no DOM). Before any code moves, two golden tests pin today's behaviour:
- **World layout:** a fingerprint of the world as built. It covers colliders, ground heights on a 2 m grid, places,
  and every placed instance and mesh on land; the order of the seeded random draws is covered through them. The reef
  isn't covered: it's built on the first dive from the same stream, so it differs per session (to be fixed with its
  own seeded stream after step 2).
- **Movement:** a fixed script of real key presses with fixed frame steps. Your pose every 10 frames must match the
  recording to 1e-6. Changing walk speed by 1% fails it.
- Goldens are regenerated only on purpose (`UPDATE_GOLDEN=1`, tests/e2e/golden/README.md), with the reason given in
  the PR.

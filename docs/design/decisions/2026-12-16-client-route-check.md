---
date: 2026-12-16
session: client
topic: NPC routes stay within reach of open ground
files: [tests/e2e/routes.spec.mjs]
---
- Every NPC route spot in content/cast/*.json, and every point on the legs between spots (checked every 0.5 m), must
  have open ground within 2 m. Otherwise no settler can stand within the game's 3 m talking range (4 m on the server),
  and the NPC visibly walks through trees.
- `tests/e2e/routes.spec.mjs` checks this with the game's own collision.
- The 24 problems found today (Hank, Augie, Bagel, Lune, Bernardo) are listed as known. The test fails on any new
  problem, and also on a known one that has been fixed, so each fix removes its line. Characters own the fixes (moving
  spots); visuals could instead shrink colliders where a spot is right.

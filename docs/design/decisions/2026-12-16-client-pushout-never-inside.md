---
date: 2026-12-16
session: client
topic: Collision never leaves a body inside a solid; a gap narrower than you is a wall
files: [src/core/collide.ts, tests/e2e/routes.spec.ts]
---
- **pushOut never leaves a body inside a world collider** (backend1 found 30 of 742 circles that did): an exit that
  the world's edge would undo goes round the circle to the nearest way out inside the world; from the exact centre,
  toward the river; a cluster that trades a body back and forth gets up to 4 passes, then the nearest place it fits.
- **Where the old way was right, nothing changes, bit for bit** (the old-collision test now compares every case where
  the old result wasn't inside something; the movement golden is unchanged).
- **A gap between two stems narrower than your body (0.6 m) is now a wall.** One pass used to let you squeeze through
  into the overlap. Paths round trees (src/sim/paths.ts) already avoided these; the camps test's straight-line walk
  now follows one.
- **The route check follows the legs NPCs really walk** (planRoutes, as the server does), not the straight line
  between spots, which can now cross a wall of stems the NPC goes round (tests/e2e/routes.spec.ts, was .mjs).

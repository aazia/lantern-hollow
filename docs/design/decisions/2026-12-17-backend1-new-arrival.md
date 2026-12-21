---
date: 2026-12-17
session: backend1
topic: New arrivals choose less and have a home from the first frame (first-session brief)
files: [shared/settler.ts, src/sim/tent-sites.ts, tools/world/tent-sites.ts, server/core/town-core.ts]
---
- Behind `NEW_ARRIVAL = "on"`, off everywhere until the client and the lessons are ready.
- At creation: drifter only, one build, no face choices, one glow (`#ffc070`), no keepsake or history, no apostrophes.
  Stored records read as before.
- The server takes the best free site from content/world/tent-sites.json, stands the tent at once and puts the settler
  by its door facing the frog. Room for a mature Dreamseed beside it stays reserved (radius 1.2, height 2.6)
  [DEFAULT, Azia to confirm]. Overhead room isn't checked yet (colliders are ground level).
- A new life after final death gets the same ready home [DEFAULT, Azia to confirm].

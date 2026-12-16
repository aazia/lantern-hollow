# Visuals status (2026-12-16, night)

**In review (GitHub CI, riverbank changes):**
- #320: Astra batch 1 giants v4 + the Moonbell at the old spotted places.
- #326: giant heights by location (stacked on #320).
- #327: fairy lights (stacked on #326).
- Batch 2 v2 small growth (branch `visuals-astra-growth`, off main).

**Preview:** lantern-hollow-preview.aziiia.workers.dev (password), built from #327.

**Next, in order:** trail fix (main has 160 trail points where collision pushes you; plan first, check in CI); cobblestone, level paths (plan first); moss-strand LOD; translucent stems; Palm Court lighting and grade.

**Moved to props:** tents, batch 3 and 3b, Palm Court dressing, chess boards.

**CI:** full local checks, `[skip ci]` on the head commit, then "ready: #N @sha" to the PM. Riverbank or server-data PRs go through GitHub CI with all 3 baselines. Heavy work one at a time.

**For visuals:** after moving or adding anything solid, `node tools/world/colliders.mjs`, then the layout golden. After editing paths.json or terrain.json, `node tools/world/paths.mjs` / `terrain.mjs`, then map, colliders, goldens.
- Rollback switches: `?giants=old`, `?heights=old`, `?fairylights=off`, `?growth=old`.

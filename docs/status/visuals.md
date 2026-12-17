# Visuals status (2026-12-16, late)

**Merged:** #377 camera near-fade (part A), #349 bagel size, #320 Astra giants + gills B, #301 hills, #289 riverbank baselines.

**In CI (blocked by bug.spec at 480×270 until client's ⚙ scroll fix lands; then merge main and re-push):**
- #353 trail fix (trails clear; market-to-dance bends round Bernardo's stand, old and #376 spots; candleflame-2 moved, backend2 OK).
- #326 giant heights (parasols 0.7; walkTo helper routes round solids, backend1 OK); Linux baseline in.
- #327 fairy lights (on #326); needs its own Linux riverbank baseline from CI.
- #340 Astra growth (draft): Linux baseline after Azia's OK.

**Queue, in order:** camera C (solid meshes match colliders) → camera B (`eyeClearance` in core; client wires it) → chess (Bone Garden clearing at (22, −72), rotated 90°; Heartwood spot under a lavender riverbank giant, off the pond, with a grass clearing; coordinates to client) → caves/looks pass (goblin houses become cave mouths: draft content/world/caves.json to props first; Hank's green, Bagel's label) → Moss, Lune's six-legged dog (characters' description, then a style check with the PM) → pond dish + the swim-bend wading beach (bank (−1.5, 1), water (4.5, 1); approved) → trail fix (b): giant stems off trails.
**Notes:** Augie's black tent by the dark grove (with props). Batch 2b import (root giant A, lantern-giant flakes) after Azia's placement.

**CI:** full local checks. Riverbank or server-shared data changes go through GitHub CI with all three baselines; push baseline commits without [skip ci]. Otherwise `[skip ci]`, then "ready: #N @sha" to the PM.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json or terrain.json: `node tools/world/paths.mjs` / `terrain.mjs`, then map (tools/map/sample.ts + paint.py), colliders, goldens.
- Frame ms: 6-frame blocks (the reflection cadence). Camera cover: the camera-clear e2e (near plane 0.05 vs 0.3 m).

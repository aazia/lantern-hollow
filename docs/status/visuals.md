# Visuals status (2026-12-16, late)

**Merged:** #377 camera near-fade (part A), #349 bagel size, #320 Astra giants + gills B, #301 hills, #289 riverbank baselines.

**In CI (main merged after #388):** #401 camera C (backend1 OK).
- #353 trail fix (trails clear; market-to-dance bends round Bernardo's stand, old and #376 spots; candleflame-2 moved, backend2 OK).
- #326 giant heights (parasols 0.7; walkTo helper routes round solids, backend1 OK); Linux baseline in.
- #327 fairy lights (on #326); needs its own Linux riverbank baseline from CI.
- #340 Astra growth (draft): Linux baseline after Azia's OK.

**Queue, in order:** camera B (#PR, `eyeClearance` in core; client wires it) → caves pass (Astra's three mouths in rock faces at the right bank's rise, dark dead-ends, goblins fade in and out; goblins.ts in my PR, client reviews; caves.json to props for their PR 2) → third-person camera (V key and ⚙ with client) → chess (Bone Garden clearing at (22, −72), rotated 90°; Heartwood spot under a lavender riverbank giant, off the pond) → Moss (moss.md §3a; style check with the PM) → pond dish + swim-bend beach (add the `swim-bend` place) → trail fix (b): giant stems off trails, plus a spur to Augie's door (14.88, −34.75) → batch 2b.
**Notes:** memorial trees moved to props. Looks pass leftovers: Hank's green, Bagel's label.

**CI:** full local checks. Riverbank or server-shared data changes go through GitHub CI with all three baselines; push baseline commits without [skip ci]. Otherwise `[skip ci]`, then "ready: #N @sha" to the PM.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json or terrain.json: `node tools/world/paths.mjs` / `terrain.mjs`, then map (tools/map/sample.ts + paint.py), colliders, goldens.
- Frame ms: 6-frame blocks (the reflection cadence). Camera cover: the camera-clear e2e (near plane 0.05 vs 0.3 m).

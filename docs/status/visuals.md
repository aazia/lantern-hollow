# Visuals status (2026-12-16, afternoon)

**Merged:** #272 the ghost look (strong, frost + glow inside compM), #265 people LOD. Open: #271 Hank always carries his banjo.

**Paths PR 1** (branch `visuals-paths`, local, not pushed). Done: paths.json, core onPath/deckAt/deckTop (data copied in by tools/world/paths.mjs), decks in the movement step (client's lines), plants off the trails, trails in the ground shader, glow mushrooms, PLACEHOLDER bridge decks (one mesh; models wait on the Astra test), map, well + Forum board moved (Palm Court), frog help, decision, goldens (movetrace now starts at z 121, clear of B1). Arrival ms: High 18.5 → 18.3–18.8, Low 13.5 → 13.1–14.9 (noise). Still to do: banded rails after client's #274. Merge order: #274 → backend1's checkMove-y → paths.

**Astra style test** (local build only): moonbell (main), embercaps (keep red), waylight, foxglove-wagon, honey-stump, sedge/anemones, lovers-gate as the Palm Court entrance. A = our lighting, B = their shading adapted. Sheet for Azia. Modelling paused until it answers.

**Queued:** paths PR 2 (ladder + canopy walk; plan first); animations PR (sit/talk/crouch → library clips, lean 70%); the Eldest warden-d (after Astra).

**Waiting for Azia:** fairies' other 4 answers; the board's papers follow the Forum after launch (noted).

**CI:** full local checks, `[skip ci]` on the head commit, then "ready: #N @sha" to the PM. Heavy work (renders, Blender, e2e) one at a time.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json: `node tools/world/paths.mjs` (a unit test catches it if stale).
- Measure people with `tools/sheet/crowd.html?lod=1`. Frame ms: 6-frame blocks (the reflection cadence).

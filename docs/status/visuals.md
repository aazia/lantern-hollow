# Visuals status (2026-12-16, evening)

**Merged:** #287 thin + solids, #278 paths and bridges (PLACEHOLDER decks), #272 the ghost look, #265 people LOD.

**Hills (landscape PR 1, branch `visuals-hills`):** 15 hills/dells in content/world/terrain.json → core heightAt `lift` (generated src/core/terrain-data.ts). 0 near water and places (unit test to 1e-9), slopes ≤ 0.55. Map repainted. Goes through GitHub CI (riverbank ×3). Next: 2 grove zone, 3 pond (wade only, isWater counts it; move.ts lines OK'd by client), 5 flora. Fungi `at` positions for backend2 after #299 + hills.
**Riverbank baselines:** #289 (480 darwin + linux from its own CI).

**Astra:** handoff folder on Azia's Desktop (~/Desktop/Lantern-Hollow-for-Astra, the PM reviewed it). Sheet 1 picks: moonbell style, embercaps (red), lovers-gate = the Braid. Test build: branch `visuals-astra-test` (local only, never merge). Sheet 2 next: wagon, waylight, honey-stump, sedge/anemones, the Braid at Palm Court (characters' frog entry rides with it).

**Queued:** paths PR 2 (ladder + canopy walk; plan first); animations PR (sit/talk/crouch → library clips, lean 70%); the Eldest warden-d (after Astra); creatures.html `&scale` (branch `visuals-astra-pack`, small PR).

**Waiting for Azia:** goblin houses (canon says caves), look.png to Astra, fairies' other 4 answers.

**CI:** full local checks, `[skip ci]` on the head commit, then "ready: #N @sha" to the PM. Heavy work one at a time.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json or terrain.json: `node tools/world/paths.mjs` / `terrain.mjs`, then map (tools/map/sample.ts + paint.py), colliders, goldens.
- Measure people with `tools/sheet/crowd.html?lod=1`. Frame ms: 6-frame blocks (the reflection cadence).

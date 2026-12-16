# Visuals status (2026-12-16, evening)

**Merged:** #301 hills, #289 riverbank baselines, #287 thin + solids, #278 paths and bridges (PLACEHOLDER decks), #272 the ghost look, #265 people LOD.

**Fungi spots (branch `visuals-fungi-spots`, Azia OK'd the sheet):** 60 `at` positions in content/rules/fungi.json from tools/world/fungi-spots.ts; placeholder clusters (src/world/fungi.ts). GitHub CI.
**Astra batch 1 giants (branch `visuals-astra-giants`, WIP):** loader + LODs 30/60 m + underside glow + route-guarded colliders; `?giants=old` rollback. Next: fix 2 tests, stalk colours per type, shots vs Azia's v2 sheet, perf, walk build. Then heights by location, fairy lights, batch 2 (small growth). Opening screen parked.
**Riverbank baselines:** #289 (480 darwin + linux from its own CI).

**Astra:** handoff folder on Azia's Desktop (~/Desktop/Lantern-Hollow-for-Astra, the PM reviewed it). Sheet 1 picks: moonbell style, embercaps (red), lovers-gate = the Braid. Test build: branch `visuals-astra-test` (local only, never merge). Sheet 2 next: wagon, waylight, honey-stump, sedge/anemones, the Braid at Palm Court (characters' frog entry rides with it).

**Queued:** paths PR 2 (ladder + canopy walk; plan first); animations PR (sit/talk/crouch → library clips, lean 70%); the Eldest warden-d (after Astra); creatures.html `&scale` (branch `visuals-astra-pack`, small PR).

**Waiting for Azia:** goblin houses (canon says caves), look.png to Astra, fairies' other 4 answers.

**CI:** full local checks, `[skip ci]` on the head commit, then "ready: #N @sha" to the PM. Heavy work one at a time.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json or terrain.json: `node tools/world/paths.mjs` / `terrain.mjs`, then map (tools/map/sample.ts + paint.py), colliders, goldens.
- Measure people with `tools/sheet/crowd.html?lod=1`. Frame ms: 6-frame blocks (the reflection cadence).

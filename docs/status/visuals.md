# Visuals status (2026-12-16, night)

**Merged:** #313 fungi spots, #301 hills, #289 riverbank baselines, #287 thin + solids, #278 paths and bridges (PLACEHOLDER decks), #272 the ghost look, #265 people LOD.

**Giants:** #320 batch 1 (draft; HOLD for Astra's gill fix, then a file swap; review artifact 9tL4NPCPxDwcpxZYZKS67F). #326 heights by location, stacked (draft; content/world/giants.json; review UUYYFcENjK2gx6M4cij1zF; asked Azia: move 2 overhanging giants? a ring of tall giants?). `?giants=old`, `?heights=old`. Fungi spots after a world change: `tools/world/fungi-spots.ts --keep`. Next: fairy lights (plan), then batch 2 v2 (small growth).
**Riverbank baselines:** #289 (480 darwin + linux from its own CI).

**Astra:** handoff folder on Azia's Desktop (~/Desktop/Lantern-Hollow-for-Astra, the PM reviewed it). Sheet 1 picks: moonbell style, embercaps (red), lovers-gate = the Braid. Test build: branch `visuals-astra-test` (local only, never merge). Sheet 2 next: wagon, waylight, honey-stump, sedge/anemones, the Braid at Palm Court (characters' frog entry rides with it).

**Queued:** paths PR 2 (ladder + canopy walk; plan first); animations PR (sit/talk/crouch → library clips, lean 70%); the Eldest warden-d (after Astra); creatures.html `&scale` (branch `visuals-astra-pack`, small PR).

**Waiting for Azia:** goblin houses (canon says caves), look.png to Astra, fairies' other 4 answers.

**CI:** full local checks, `[skip ci]` on the head commit, then "ready: #N @sha" to the PM. Heavy work one at a time.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json or terrain.json: `node tools/world/paths.mjs` / `terrain.mjs`, then map (tools/map/sample.ts + paint.py), colliders, goldens.
- Measure people with `tools/sheet/crowd.html?lod=1`. Frame ms: 6-frame blocks (the reflection cadence).

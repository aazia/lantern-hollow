# Visuals status (2026-12-16, evening)

**Merged:** #278 paths and bridges (PLACEHOLDER decks), #272 the ghost look, #265 people LOD.

**Thin + solids** (branch `visuals-thin-solids`): content/world/foliage.json (grass 70%, arrival grass 80%, ferns and spikes 75%, vines and reeds 80%, by position hash); mushrooms and puffballs ≥ 1.5 m solid in non-clearable meshes; woodpile, washing posts, fences and lantern posts solid. Colliders 475 → 946. Arrival ms: High 18.8 → 17.3, Low 13.3 → 12.6. Tents: client + backend1 (tents.json collide.half). Ghosts passing through: client's.

**Astra:** handoff folder on Azia's Desktop (~/Desktop/Lantern-Hollow-for-Astra, the PM reviewed it). Sheet 1 picks: moonbell style, embercaps (red), lovers-gate = the Braid. Test build: branch `visuals-astra-test` (local only, never merge). Sheet 2 next: wagon, waylight, honey-stump, sedge/anemones, the Braid at Palm Court (characters' frog entry rides with it).

**Queued:** paths PR 2 (ladder + canopy walk; plan first); animations PR (sit/talk/crouch → library clips, lean 70%); the Eldest warden-d (after Astra); creatures.html `&scale` (branch `visuals-astra-pack`, small PR).

**Waiting for Azia:** goblin houses (canon says caves), look.png to Astra, fairies' other 4 answers.

**CI:** full local checks, `[skip ci]` on the head commit, then "ready: #N @sha" to the PM. Heavy work one at a time.

**For visuals:**
- After moving or adding anything solid: `node tools/world/colliders.mjs`, then regenerate the layout golden.
- After editing paths.json: `node tools/world/paths.mjs` (a unit test catches it if stale).
- Measure people with `tools/sheet/crowd.html?lod=1`. Frame ms: 6-frame blocks (the reflection cadence).

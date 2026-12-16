The giant mushrooms are now Astra's batch 1 models (made by Azia with Astra, ChatGPT): 7 types with 3 detail levels each, in assets/models/giants/. Our Blender giants and their pipeline stay as they are, and `?giants=old` loads them, both for comparison and as the rollback. Azia reviews the result before anything deploys.

- **Same world:** every giant keeps its place, height and turn, with no change to the seeded draws. Heights by location are a separate step that comes next.
- **Detail levels:** a giant switches at 30 m and 60 m from the camera (tests/e2e/giants.spec.mjs walks away from one and back).
- **Night look:** the painted material (map × vertex colour) is used, and the undersides are self-lit so every cap glows warm underneath. The stems and cap tops stay lit by the scene, as Astra's notes ask (the files carry no glow mask). Each smaller cap adds its own small glow.
- **Stalk colours (Azia):** each type has a stalk colour that suits its cap:
  - spotted: cream to beige
  - parasol: Astra's violet, deeper at the foot
  - dome: lavender
  - tiered dome: bone
  - crooked dome: rose-lilac
  - bell: blue-grey
  - funnel: peach to amber

  Old giants by the river are paler and creamier; grove giants are cooler and darker, with moss-grey at the foot. A small personal shift comes from each giant's position, so a giant is the same colour on every load. Stalks are found by their painted colour and height (src/world/models.ts `stalkMask`). The tint is one per-giant uniform pair set before each draw, so there are no new materials or programs.
- **Solids (Option A, the PM for Azia):**
  - Each giant's stem circle comes from Astra's stem marker (× 1.8).
  - Side stems and small mushrooms that reach the ground add their own circles, measured from the mesh near the ground.
  - Any circle that would reach a trail, an NPC's route, a bridge end or a named place is trimmed back, and never below the old stem circle (`__h.giantShrinks` lists the 10 trims).
  - The wider solids move some seeded plants and creatures that avoid solids, so layout counts changed while nothing went missing.
- **Cost:** frame time is unchanged within noise at High and Low, with fewer draw calls and triangles than the old giants.

## v4 and the Moonbell (Azia, via the PM)
- v4: fine gills on every type. No red spotted giants: their 19 places draw Astra's Moonbell (`assets/models/moonbell/`) at its own 5.5 m (±5%), with its stem marker (1.35 m) as the foot's one collider, through the route guard.
- Level 0 is Astra's original: her reduced level 0 lost the gill stripes. Markers come from her level 1.
- Gills light from inside (Azia's pick, B of four): brightest at the roots and stem top, peach-rose turning lavender at the edge, with a matching glow under each cap; Astra's painted lines stay as shape. `?gills=old` is the rollback.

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

## The Moonbell replaces the red spotted giant (Azia, via the PM, 2026-12-16)
- **v4:** Astra's batch 1 v4 gives every type fine gills (dome-b, dome-c and bell were re-exported; the markers and hooks are unchanged).
- **No red spotted giants anywhere.** The 19 places that drew batch 1's spotted giant now draw Astra's **Moonbell** from her first package: the blue giant from the morning style test. The files are byte-identical to the ones Azia saw (`assets/models/moonbell/`, 2 levels of detail, beyond 30 m the second; no third level is faked).
- **Its own height:** 5.5 m, ±5% per giant ("the moonbell can stay at 5.5 m"), not the height its place asks for. Same positions, same seeded draws.
- **Markers in code:** it has none, so the stem (the flared foot, 1.6 m) and gills (3.1 m up) are measured from the model and set in src/world/models.ts. The collider is one circle for the whole foot, through the same route guard as the others. The gills glow cool lavender.
- **Knock-on:** small mushrooms that cluster under giant caps sit under its smaller cap (2.3 m), so about 180 small stems moved; the giants' colliders went from 961 to 959.
- The batch 1 spotted files stay in assets/models/giants/ as Astra delivered them, unused. `?giants=old` still draws the Blender set (the rollback).

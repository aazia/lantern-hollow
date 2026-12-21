# The Upper Years' bottle homes in the game (plan B)

Astra's four Batch 3b bottle homes stand round the fairy glade's edges, on the spots the PM approved (plan B: a
solid footprint, no walkable deck yet, map entries). Doors are closed and there's no way in
(decisions/2026-12-16-characters-bottle-homes.md).

| Home | Spot | Turn (rotY) | Front faces |
|---|---|---|---|
| orb-keeper (H1) | (−18.79, 117.71) | −3.074 | the hall trail, 10.5 m south (re-aimed) |
| planter (H2) | (−11.5, 85) | 0.884 | its nearest trail |
| bringer (H3) | (−14.5, 102) | 0.281 | its nearest trail |
| eldest (H4) | (−10.5, 124) | 2.727 | its nearest trail |

- **Models:** her files (checksummed, in assets/src/astra/batch-3b/) join landmarks.glb. Each home's separate
  liquid_glow mesh becomes its own model, `<id>-liquid`. It's drawn unlit and slightly see-through, so the bottle
  glows from inside. It holds still for now: she left the liquid's movement to us.
  - Levels switch at her 30 and 70 m.
  - landmarks.glb grows from 0.56 to 1.36 MB; all twelve files share one atlas.
- **Solid:** one circle, r 2.1, over the bottle (3 m across), stump and stilts. Her boardwalk and steps reach past
  it (about 2.6 m to the sides) and aren't walkable yet.
  - 2.1 rather than a full-footprint 2.4: the eldest's home stands 2.34 m from a harvest spot (fungus-pockmark-2).
    Regenerating the fungi spots would have moved 48 of 60 of them, so the circle stays clear of it instead.
- **Grass and flowers** are cleared 3 m round each home, the same clearing as tents and memorial trees, so nothing
  grows through the boardwalk.
- **On the map:** home-orb-keeper, home-planter, home-bringer and home-eldest in places.json.
  - New `kind: "home"`.
  - New `"flat": false`, with visuals' OK: the hills aren't flattened round them, so terrain-data.ts doesn't change.
    Flattening would have dented the hill south of the planter's home by up to 1.65 m.
  - Tents keep their usual 4 m from them.
  - The cooking-fire hint skips homes, so it still says "by Bernardo's stand" rather than "by the bringer's
    bottle".
- **Known on main:** a giant's low cap overhangs the eldest's home until visuals' #326 (giant heights) lands, as
  the Batch 3b layout notes said.
- **`?props=old`:** hides the homes but keeps their solids, like every landmark.

The glade pond is carved into the land by the fairy glade, following props' spec, which Azia approved. The data is in content/world/ponds.json and the carving in src/core/ponds.ts.

- **Shape:** an ellipse at (−13.5, 112.5), 7.14 × 5.02 m. Its floor is 1.04 at the centre, rising smoothly to 1.34 at the rim, with no lip.
- **Rim:** the ground just outside rises to at least 1.54, so the water (y 1.49) never spills. The ground is back to the land as it was 1 m out.
- **Wading gap:** on the north (+z) side, 1.8 m wide. It ramps in at a slope of at most 0.3 (0.25 as built). Elsewhere the bank is a short, steep 20–40 cm step.
- **Wade-only:** the water is above the river's, so nobody dives here. The player and NPCs walk on the dish floor.

The water (src/world/ponds.ts) is a still, flat surface painted in the river's blues. It is lighter toward the shallow rim, where the floor shows through, with the haze as its sheen, slow breeze rings and a few glints. It has no mirror: the river's reflection is rendered for the river's own plane, which is 2.3 m lower. The surface reaches 0.3 m past the rim, where the raised rim hides its edge, and 1 m out along the gap, where the ramp rises out of it.

Nothing grows in the pond: plants, their glows and fungi spots are kept out (`inPond`). Nobody can pitch a tent there ("that's the pond").

What changed:
- Colliders lose two small flowers that stood in the water.
- One meadow fungi spot that sat on the wading ramp was placed again (`--keep`). The spots tool now draws 1200 meadow candidates instead of 400, so a re-placed spot still finds room.
- The world's seeded stream is unchanged; this was checked at every init stage.

Props' Mooncup palm moves out of the water before their #491 merges. Rim stones, if Astra ever makes some, go against `PONDS`.

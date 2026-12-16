---
date: 2026-12-16
session: visuals
topic: Where creatures spawn (content/world/spawns.json)
files: [content/world/spawns.json, tests/unit/spawns.test.ts]
---
- Spawn zones are data: circles in world x, z, keyed by biome. A species spawns in the zones whose biome is its own
  (content/creatures/<id>.json `ecology.biome`), so there is no species list to keep in sync. Shape agreed with backend1
  for the server's spawner: `circle {x, z, r}`, optional `alt` (metres above ground; negative is depth), optional `time`
  (day, night, any). `avoid` documents what a circle was drawn clear of; the server ignores it.
- 134 zones drawn from the world as built: riverbank 2.5–6.5 m from the water, the river itself, open meadow by day,
  tall grass by the forest edge at night, around the fairy glade (outside the clearing) at night, under the gills of the
  smaller giant mushrooms, around the caps of the colossal ones at night, and the forest floor at their feet.
- tests/unit/spawns.test.ts is the guard (the spawner rejects nothing): every circle inside the world, on land and out
  of the clearings, river zones wholly in the water, and every land species has a zone. Reef species have none.
- When visuals move giant mushrooms or clearings, check the zones (the test catches clearings and water, not
  mushrooms).

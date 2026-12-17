# Trails you can walk (visuals, 2026-12-16)

- **Why:** a settler standing on a trail was pushed off it at 160 points (the trail test). Trails crossed or ended on solid things: the dance orb, the brew pot, Bernardo's stand, a goblin house, a giant tree trunk by the plaza, fence and line posts, and five giant mushroom stems.
- **Trails bend round what stands at a place (content/world/paths.json):**
  - Trails that met at the dance orb or the brew pot now stop at its rim.
  - The village and market trails pass beside Bernardo's stand.
  - The hall trail bends round the big trunk.
  - The wishing-well trail meets the root arch along its axis, so it doesn't clip the rail.
  - The long walk leaves the plaza west of the goblin houses and the trunk.
  - The caves trail has no way through north of the trunk. It now branches off the long walk and goes south of the trunk, between two giants.
  - The map is repainted from the new trails.
- **Thin solids by a trail aren't solid (src/world/openTrails.ts):** this covers posts and thin stems up to 0.12 m with no height band, whose edge is within 0.6 m of a trail's edge. They are drawn as before. Bridge rails stay solid.
- **Giant stems (part b):** five giants' stems still stand on trails. They step off with the giant-heights change (#326). Until then tests/e2e/trails.spec.ts lists them as known.
- **What moved:**
  - colliders.json: 4 thin circles out (2 thin stems on the new trails, the washing line's 2 posts) and 2 thin stems in where the old caves trail was. 946 in all.
  - One fungi spot (candleflame-2) moves 1 m east, off the new village trail.
  - The paths test now asks that a trail reaches each place within 2 m (the orb and the pot are solid at their centres).
- **Rollback:** revert this change. Nothing else depends on it.
- **Market to dance ground:** its first bend is at (−6.7, 98.8), so the trail clears Bernardo's stand at its old spot and at props' new one (#376, (−8.9, 99.3)). candleflame-2 moves again, to (−5.0, 101.2), off the new bend.- **After #376 (Astra's landmarks):** three trail points were inside its new solids, so they move to the rim. The village/hall junction moves to (−8.9, 104.3), beside the communing orb stand. The village walk now ends at (−14.1, 97.57), at the cooking fire's rim. The long walk meets the root-arch trail at (16.06, −12.73), at the wishing well's rim. Each is within 2 m of its place.

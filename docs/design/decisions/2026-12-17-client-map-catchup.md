---
date: 2026-12-17
session: client
topic: The map catches up with the world - bridges, the broken plank bridge, townsfolk's tents, caves
files: [docs/design/hosting.md]
---
The map (M) now also shows, each named on hover like the places:
- The three bridges, at their middles (the sheet paints them). The goblin plank bridge is drawn broken, as v1 shows
  it, until the world says it's mended (`setMapBridge`, for visuals' #418 `setBridgeState`).
- Bernardo's and Augie's tents (their routine's tent spot), once each is in the hollow: Augie's appears when he
  arrives.
- The goblin caves, once the world passes their mouths (`setMapCaves`, for visuals' caves pass).
Memorial trees now show their name on hover too. The reading circle comes as a place in places.json (visuals'), at
Palm Court under the palms; the map draws every place on its own.

---
date: 2026-12-16
session: client
topic: You arrive at shared/places.ts ARRIVAL
files: [src/player/player.ts, content/world/places.json]
---
- The game places you at `ARRIVAL` (shared/places.ts, from content/world/places.json), the same point the server
  uses for new settlers, instead of computing its own.
- places.json's arrival x is now the world's exact arrival bank (−7.8626, was rounded to −7.9), so nothing moved:
  the spawn, the riverbank screenshot and the movement golden are unchanged.
- A unit test keeps `ARRIVAL` on the clear bank the world keeps for you, to a millimetre.

---
date: 2026-12-16
session: client
topic: The map (M), and sound moves to N
files: [src/ui/map.ts, src/player/input.ts, src/ui/hud.ts, index.html]
---
- **M opens the map** and N toggles sound (the speaker button stays). The hints and the intro card say so.
- **What it shows:** visuals' painted map (content/world/map.json; x right, z up the image), whole from the start.
  - Every place in content/world/places.json, as a dot (dashed for placeholders); its name shows on hover.
  - You, with an arrow pointing where you face.
  - Your tent, once claiming sets it.
  - The town's NPCs and other settlers online.
  - Solo: only you and the places.
- **Opening and closing:** it opens only on land. It closes on M, Esc (outside fullscreen), or a click outside the
  painted sheet. The cursor stays visible.
- **Place names show only on hover** (Azia): every place is a dot (placeholders dashed), and hovering it shows its
  name. People's names (NPCs, settlers, your tent) are always shown, each on the first side of its mark that overlaps
  nothing, or hidden if none is free.
- **Until the server's town-wide feed (mapOpen / mapFeed) exists,** NPCs and settlers come from the nearby
  snapshots, so distant ones don't show yet.
- **The world's name labels hide while the map is open.**

---
date: 2026-12-16
session: client
topic: Chess seats follow Astra's brief (white on the board's −z, 0.55 m from the centre)
files: [content/world/chess-boards.json, src/sim/chess-boards.ts]
---
- **The board's +z points from the white seat to the black seat** (rank 8 toward +z), as in Astra's chess brief, so
  `seatPose` puts white along −z and black along +z (it had them the other way round).
- **seatOffset is 0.55 m** (the brief's seat centre from the board's centre line; it was 0.9), so Astra's boards drop
  in without changing a number.

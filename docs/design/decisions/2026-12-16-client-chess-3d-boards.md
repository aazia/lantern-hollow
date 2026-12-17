---
date: 2026-12-16
session: client
topic: Chess D1 - Astra's Stage C boards in the world, from her sockets, behind ?chess
files: [docs/design/chess.md, content/world/chess-boards.json]
---
Astra's Stage C art (54 GLBs, approved by Azia) replaces the earlier files; same ids, same sockets. The board data is
rebuilt from her markers (square_a1, the two stand spots, the stem, the Bone Garden's ten rib feet) with one Z
reflection, so a1 is the dark square at White's near left (checked by geometry and by pixels in
tests/e2e/chess3d.spec.mjs). Boards are LOD models; pieces are instanced, full detail within 6 m. You choose a board by
standing within reach of either stand spot (`standPose`; `seatPose` stays as a deprecated alias until the server moves).
Still behind ?chess. The Bone Garden stays at its old spot until visuals' clearing at candidate B (22, −72), rotated
90°, lands; the Heartwood site needs its grass cleared (visuals). Leaving a game no longer reopens the board when its
ending arrives.

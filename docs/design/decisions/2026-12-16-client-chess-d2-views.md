---
date: 2026-12-16
session: client
topic: Chess D2 - play on the 3D board: at the board, from above, or flat
files: [docs/design/chess.md]
---
Per the approved PR D plan, behind ?chess:
- Once the 3D boards are in, an open game is seen **at the board** by default: seated eye height (0.95 m) at the
  Heartwood, an overlook from 6 m behind your end at the Bone Garden. **From above** looks straight down with your
  side at the bottom. **Flat board** is the 2D panel as before (the fallback). Your choice is remembered.
- In the 3D views the panel shrinks to the top-left corner (names, the view buttons, the status, Resign and Leave),
  and you click the pieces and squares on the board itself; your picked piece, where it can go and the last move are
  marked on the squares.
- A move travels for half a second (a small arc on the table; a lift and glide at the Bone Garden); a taken piece
  shrinks away. Reduced motion: pieces simply move.
Not in D2: the mover pointing, spores on a capture, the Bone Garden NPC stand pose (backend2), and piece obstacles (D3).

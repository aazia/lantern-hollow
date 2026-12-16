---
date: 2026-12-16
session: client
topic: Chess board seen from above, A → Play chess, the NPC thinking in a Worker, watching
files: [src/ui/chess/board.ts, src/ui/chess/play.ts, src/ui/chess/worker.ts, src/ui/chess/think.ts]
---
- **The 2D board** (docs/design/chess.md) opens when you sit: click your piece, then a marked square; a promotion asks
  which piece. The server is the referee: a click only proposes `move {uci, ply}`, and the board always shows the
  server's position. Resign and Leave the board (or Esc) are the only buttons; no draw offers.
- **A by a board** (within sitReach) offers "Play chess" (a choice: play the nearest NPC at Easy, Medium or Hard, or
  wait for another player), "Play <name>" when someone is waiting, or "Watch the game" when one is on. Watching is
  client-only and read-only, from either board; walking away ends it.
- **The NPC's move** is thought out in a Web Worker in the seated player's browser and sent once per ply as
  `npcMove`; a newer position drops an older answer.
- **While at the board you don't walk**; keys other than Esc are ignored.
- **Hidden in the world for now** (Azia): no placeholder boards; A offers nothing chess-related and nobody hears
  "waiting to play" until Astra's boards arrive and Azia places them. `?chess` turns it on for dev and tests. The
  frog's chess answers come back with it.
- **Shapes follow the agreement with backend1** (each side `Who & { board }`, both may sit at one board; a finished game lingers 2 minutes and a new one may replace it; `seated` is yours only); the UI waits for PR B's `chess` message before it is reachable in
  play (draft until then).

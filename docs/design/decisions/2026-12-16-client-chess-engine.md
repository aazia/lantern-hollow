---
date: 2026-12-16
session: client
topic: Chess engine in shared core; the NPC thinks in the player's browser
files: [src/core/chess/engine.ts, src/core/chess/chess.js, tools/chess/calibrate.ts, docs/design/chess.md]
---
- **Chess design** is in docs/design/chess.md (two linked boards, Azia's rules, the PM's decisions).
- **chess.js 1.4.0 is vendored** in src/core/chess/ (BSD-2-Clause, licence kept in the file; only its source-map
  comment removed), with hand-written types for the parts we use. The server validates moves with this same copy.
- **Azia's engine is ported to TypeScript** with credit. Easy and Medium are her levels 1 and 6 unchanged; Hard adds
  a transposition table, killer moves, deeper quiescence and a 2 s time-boxed iterative deepening, with no noise.
- **The NPC's move is computed in the seated player's browser** and checked by the server like any move (the PM:
  nothing is ranked; if wins ever count, it moves to the server).
- **Strength is measured offline** (tools/chess/calibrate.ts against Stockfish), never in CI; the numbers go to the
  PM and Azia.

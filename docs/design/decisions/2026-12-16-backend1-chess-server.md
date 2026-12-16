---
date: 2026-12-16
session: backend1
topic: Chess on the server: one game in SQLite, checked moves, matching, timings and endings
files: [server/core/chess.ts, src/sim/chess-game.ts, shared/chess.ts, server/migrations/0028_chess.ts]
---
- **One game, in SQLite** (migration 28): `chess_games` stores the move list (the position is replayed from it with
  the vendored chess.js, so repetition and the fifty-move count are exact), `chess_seats` the players seated
  without a game (choosing or waiting), `chess_away` those whose socket closed. The one-game lock is a check for a
  'playing' row inside the transaction. A restart loses nothing.
- **Moves carry `ply`** (how many moves the sender saw): a stale or doubled move is refused, never applied to the
  wrong position. A retried msgId does nothing. An NPC's move (`npcMove`, computed in the seated player's browser)
  is accepted only from that player, only on the NPC's turn, and checked like any move.
- **Seats:** `white` and `black` each carry their `board`; both may sit at the same board. Matching 1 (someone is
  waiting): each plays from the board they sat at; colours at random. Against an NPC the settler is white.
- **Timings** (`SIM_CONFIG.chess`): claim after 5 min on the opponent's turn; an NPC game idle 10 min is abandoned
  ('timeout'); a disconnect holds a seat or game 2 min ('gone', no result); the walking NPC must arrive in 3 min
  ('npc_left'; matching skips NPCs whose walk would take longer); an ended game stays on the boards 2 min, and a new
  game may start meanwhile; the waiting announcement at most once per player per 10 min.
- **Leaving the board** (`stand`) mid-game: the other side wins, reason 'left' (not 'resign'); before any move the
  game is off.
- **A chess NPC is busy** while the game names it and its errand is walking or seated: derived, never the
  conversation's busy_with, so the bedside can take it at once (the game then ends 'npc_left'). Talking to it gets
  characters' banked line (content/cast/chess/busy.json), never AI.

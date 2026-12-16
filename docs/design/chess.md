# Lantern Hollow — Chess: two linked boards

## Chess

Two linked boards. Azia's design (2026-12-16), the plan approved by the PM; her rules win where
they differ from the lore she pasted.

**The two boards**
- **The Heartwood board:** on the riverbank, beneath a giant lavender mushroom, two moss seats grown from one tree.
  Hank grew it. Pale sapwood against deep purple heartwood. Pieces: king, branches round a glowing amber seed; queen,
  a wooden flower; bishop, a leaf bud; knight, a carved thistlehound; rook, a mossy stump; pawn, a sprouting acorn.
- **The Bone Garden:** in the dark grove beyond the wishing well. The board grows from the earth (pale lichen and
  dark moss squares), ringed by the ribs of a long-dead creature. Pieces: king, a ribcage round a lantern flower
  with a fiddlehead crown; queen, a moonbloom with preserved moth wings; bishop, a gillfinch skull with a feather;
  knight, a thistlehound skull on a fern neck; rook, mossback shell plates; pawns, red embercaps against turquoise
  mushrooms. A captured piece decomposes into glowing spores; a promotion visibly grows the pawn into its new piece.
- **Two heights, on purpose (Azia, 2026-12-16):** the Heartwood is a table Hank grew, its surface 0.42 m up, with
  two seats (0.09 m squares). The Bone Garden grows from the ground: a 14.4 m court (1.8 m squares) at ground level,
  pieces 1.1–2.2 m tall, no seats; settlers walk among the pieces, and chess starts only on a deliberate A. Astra's
  delivery (approved by Azia) fixes the numbers.
- Later, or if cheap: moss creeps over the Heartwood board when it's unused for days and retreats when someone sits.
- Places: visuals chooses with Azia after Astra's renders; dev-only placeholder spots until then. Models: Astra;
  placeholders first.

**Rules (Azia)**
- **One linked game:** every move shows on both boards at once.
- **Real time only,** never a game over days. No chess clock; on your turn, five minutes without a move lets the
  opponent end it ("timeout"). An NPC game left idle for ten minutes is abandoned.
- **One game at a time across both boards.** While one is playing, nobody can start another; anyone near either
  board can watch (the same board view, read-only).
- **Matching when a player sits at either board:**
  1. another player is waiting (at either board): play them; the one answering sits at the other board if it's
     free, else the same one;
  2. otherwise an NPC near this board (about 6 m) plays you here;
  3. otherwise the NPC closest to either board walks to the nearest board and plays you from there; moves mirror.
     While it walks, "Hank is coming over…". If it hasn't arrived in three minutes, the game is called off.
- **Waiting for a player instead:** the seated player can choose to wait. Everyone online sees one announcement
  ("Someone is waiting to play chess at the Heartwood board"); they can wait as long as they like or stop.
- **Difficulty** (when an NPC plays): Easy, Medium, Hard. Azia's targets: Easy about 100–300 Elo, Medium 800–1100,
  Hard 1700+. Measured offline against Stockfish (below); the real numbers go to Azia.
- **Leaving:** a disconnect holds the seat for two minutes, then the game is abandoned (no result). Resign is always
  there. No draw offers in v1; the forced draws (stalemate, repetition, fifty moves, too little material) end it.
- **Nothing is ranked or rewarded** in v1. (If wins ever feed friendship or gossip, the NPC's thinking moves to
  the server.)
- An NPC playing is busy: Space on them gets a banked line ("Mid-game. After."). NPC lines during play (greeting,
  captures, check, mate, resigning) are characters' banked lines in their voice, never live AI per move.

**How it moves**
- The mover leans and reaches (one short clip or a procedural arm lift, no full hand IK); the piece lifts, glides
  along an arc to its square and settles (about 0.4–0.6 s); a capture is removed (in the Bone Garden it decomposes
  into spores). On the far board the mirrored piece moves by itself, with no hand. NPCs reach too. Reduced motion:
  no arc, a short fade.
- **Views:** seated 3D (default), and from above, straight down, the board filling the view. **B** or a button
  switches; clicking to move works in both (the mouse is for UI, CLAUDE.md §3).

**Who does what**
- **Engine (client, src/core/chess/):** chess.js 1.4.0 vendored (BSD-2-Clause, its licence in the file) and Azia's
  own engine from her chess-trainer, ported to TypeScript with credit. Easy and Medium are her levels 1 and 6;
  Hard adds a transposition table, killer moves, deeper quiescence and a time-boxed (2 s) iterative deepening.
  The NPC's move is computed in the seated player's browser (a Web Worker, never on the frame) and sent as
  `npcMove`; the server checks it like any move.
- **Server (backend1):** one shared game in the Town Durable Object (SQLite), matching, the lock, the waiting
  announcement, moves validated with the same chess.js, resume on reconnect. Details: server/core/chess.ts and
  decisions/2026-12-16-backend1-chess-server.md (ply on moves, seats with boards, timings, endings).
- **NPC walk (backend2):** an errand on the NPC's state: walk a path to the board's seat, sit, walk home.
- **Client (UI):** the board overlay, the 3D boards and pieces, the reach and arc, the view toggle, the
  announcement, the frog's help.
- **Characters:** the lines and the lore. **Visuals:** placement and Astra's briefs.

**Calibration (dev only)**
`tools/chess/calibrate.ts` plays the levels against anchors and reports Elo with a rough 95% range. Stockfish's
UCI_Elo only goes down to 1320, so Hard is placed against Stockfish at UCI_Elo 1320/1500/1700; Medium against
Stockfish at Skill Level 0 with 10 ms a move and against Hard; Easy against a random mover and Medium. Never in CI.

---
date: 2026-12-16
session: client
topic: The game takes your position from the server when they disagree
files: [src/player/online.ts, src/player/move.ts, src/player/camps.ts]
---
- **Until now the game never took its own position from the server.** Every load started you at the arrival bank,
  wherever the server had you (asleep in your tent, say), and the server's corrections to your position were
  ignored. With solid tents, waking happens at your tent's door (the server's `doorPose`), so this matters.
- **Now:** when the server has you more than 2 m from where the game does, the game moves you there. On arrival
  (`welcome`) it also takes your facing; on a correction snapshot it doesn't. A newcomer is already where the game
  put them, so nothing changes for them; ordinary lag is a few tenths of a metre and is left alone. Only on land.
- **Standing tents are solid in the game's movement too** (src/core/tents.ts, from the `camps` the game already
  has), for everyone including the owner; claims aren't, and a ghost has no colliders at all.

---
date: 2026-12-16
session: client
topic: Talking with the town's NPCs in the 3D game
files: [src/npc/townsfolk.ts, src/ui/talk.ts, src/ui/dialogue.ts, src/ui/labels.ts, src/player/online.ts]
---
- The town's NPCs from the server (welcome/snap `npcs`) are drawn in the 3D game, only while connected.
  - They walk their routines, predicted with the server's own `routinePose`. They're held where the server says while
    they talk, or when the prediction strays more than 3 m.
  - Bodies are visuals' biped presets: Bagel wears his own (lantern shown in ET evening and night), Hank a goblin
    until his own exists, anyone else the plain settler.
- Space within 3 m in front opens a real conversation box with a town NPC. Enter sends, the NPC's "thinking" line
  shows while it waits, its answer appears as text only, and a `bye:` line closes the box after 4 s. It also closes on
  walking away, a click outside, or Esc.
- When a town NPC and one of the world's own goblins, fairies or fae are both in reach, **Space goes to the town NPC**.
  The world's people have only a pre-written line; the town NPC can answer.
- An NPC who speaks first while the box is closed shows a bubble over its head with "Space to answer"; Space opens
  the box with that line in it.
- Server refusals (too far, busy, slow down) are one plain line in the box.
- Typing is reported through backend1's `NetClient.typing` once it is on main; until then the call does nothing.
- Solo and offline: no town NPCs are drawn and Space behaves exactly as before.

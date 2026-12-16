---
date: 2026-12-16
session: client
topic: Overheard NPC–NPC lines in the 3D game
files: [src/npc/overheard.ts, src/npc/townsfolk.ts, src/ui/bubbles.ts, src/player/online.ts]
---
- When two NPCs talk near you, the server sends the whole exchange at once (`npcLine`, #150). The client shows
  line i at i × gapMs as a speech bubble over the speaker, with the NPC's name in the town's gold so it reads apart
  from player chat. Lines play in order even if they arrive out of order.
- The two turn to face each other (while standing) until a gap after the last line.
- The server only sends lines to players near enough to overhear, so the client shows every line it gets. A line
  from an NPC not in sight is skipped. Text only, never HTML (§15).
- Ambient (pre-written) lines look the same; the player can't tell, and nothing about relationships is shown.
- Pacing runs on the game's own clock, so it pauses with the game and can be stepped in tests.

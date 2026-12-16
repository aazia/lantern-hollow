---
date: 2026-12-16
session: client
topic: The map is town-wide from snapshots and camps; your own tent on it
files: [src/ui/map.ts]
---
- No `mapFeed`: snapshots already carry every NPC and every online settler with no distance filter (backend2, PM).
  The map draws from the game's own townsfolk and settlers, so it is town-wide and follows each snapshot while open.
  Backend2's contract test (#213) fails if snapshots ever get a distance filter.
- **Your tent** comes from `camps` (your own entry): the claim before dawn, then the standing tent. Other settlers'
  tents are not drawn (CLAUDE.md §3, "you and your tent") [DEFAULT].
- Asleep settlers aren't online, so they aren't on the map [DEFAULT].

---
date: 2026-12-16
session: client
topic: Hank wears his own model, and his evening banjo
files: [src/npc/townsfolk.ts]
---
- Hank now wears his own model (content/creatures/hank.json, visuals) instead of the goblin stand-in.
- **His evening banjo** (visuals' #190, characters' hank.md §4): from 19:00 to 22:00 New York time he carries it on
  his back while walking, and plays it (`play_banjo`, the banjo in hand) when he stands still. He puts it away to
  talk with you, and by day it's not shown.
- It's data: a small per-NPC table of evening props (hours, carried part, held part, clip), so others can join.
- **Not yet:** the banjo as camp set dressing by day (needs his camp's spot), and `stop_banjo` when the tune ends.

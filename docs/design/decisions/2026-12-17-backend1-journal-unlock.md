---
date: 2026-12-17
session: backend1
topic: The journal is given (J2) and the buddies' banks schema
files: [server/core/town-core.ts, src/sim/journal.ts, shared/journal.ts, src/sim/journal-banks.ts, docs/design/arcs.md]
---
- **When it's given:** in a conversation, after a judged turn, if the player has no journal, when both hold:
  - depth (recognition + continuity, averaged over the last 5 judged turns, from 3 on, with no intimacy bonus) ≥ 4;
  - friendship ≥ 40.
  - The first NPC to get there is the buddy for good.
  - Never on a care turn (no judgement) or at the bedside.
- **How:** the NPC's reply first, then one of its offer lines (a stored line, so it remembers giving it), then the
  `journal` message. Logged as `journal_given` with no text.
- **Banks:** `shared/journal.ts` `JournalBank` (zod) for characters' `content/cast/journal/<npc>.json`.
  - Each bank has offer lines, at least 20 unique prompts and sit-with-it lines.
  - A test checks every prompt's theme is one of that NPC's `journalThemes`, and that all themes are used.

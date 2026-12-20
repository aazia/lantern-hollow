### 2026-12-17 · backend1 · Azia, 2026-12-17: journal off for now
- **Azia:** "Get rid of the journal for now." It's behind a flag, `JOURNAL.enabled = false` (src/sim/journal.ts),
  which the server and the client both read:
  - no buddy offers a journal (no notebook is given), no daily prompts are made, and no `journal` message is sent;
  - `journalSave` and `journalDelete` are refused (`no_journal`);
  - the client hides the J key and the on-screen journal button.
- **Kept:** the code and the data (migration 33's tables, export and delete), so turning the flag on brings it back
  as it was. Tests of the journal turn it on for their town.
- **Parked:** sharing with the buddy (J4, #501, draft). The frog says journals are put away for now.

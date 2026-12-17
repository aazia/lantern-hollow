---
date: 2026-12-17
session: client
topic: The journal's writing pages (J1 UI shell)
files: [docs/design/arcs.md]
---
Built against backend1's J1 shapes (agreed 2026-12-17), behind a mock until their schema is on main:
- The J panel gains the writing pages once the server's `journal` arrives (no message, no journal): the buddy's
  prompt (with "Write to this"), a new page, and the list newest first with a "shared" mark.
- A page has a title (≤ 120) and a body (≤ 20,000 characters, as JS counts them), with a quiet count in the last
  thousand. It saves 5 s after you stop typing, on Save, on leaving the page and on closing the journal; one save at
  a time, and what changed meanwhile follows when it lands (the server allows 10 at once, then 1 every 2 s).
- A shared page is final: read-only, with the buddy's `response` under it. Share (J4; the button shows only when the
  connection can send it) and Delete each ask first.
- `journal_refused` is one plain line in the page; the draft stays.
- Private: drafts are only in memory here (never localStorage, the console or a bug report; a test checks the bug
  report and localStorage). The test hook gives a draft's length, never its words.
The words are characters' ([DEFAULT, Azia to confirm]), in one table (src/ui/journal.ts WORDS).

On the real messages (J1, #434): `journal`, `journalSaved` and `error journal_refused` drive the page; NetClient
`journalSave`/`journalDelete`; no Share button until J4. The first journal of a session: arriving straight after
`welcome` (within 3 s) it is the one you already had, with no line; arriving while you talk with your buddy, characters'
"{buddy} gives you a journal. Press J to write in it."; any other way, "A journal, yours to keep. Press J to write in it."

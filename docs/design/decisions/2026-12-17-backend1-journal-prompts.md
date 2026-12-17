---
date: 2026-12-17
session: backend1
topic: The buddy's daily prompt (J3)
files: [server/core/journal.ts, src/sim/journal.ts, docs/design/arcs.md]
---
- **One per New York day**, made the first time that day's journal is sent; yesterday's pending prompt lapses.
- **Source:** characters' bank for the buddy.
- **No repeats** within min(60 days, bank size − 1): a bank of 20 is a shuffled cycle. To get the full 60 days, a bank
  needs more than 60 prompts; characters offered more if wanted.
- **In the journal only for now.** The buddy raising it in conversation changes the dialogue prompt, so it waits
  until replay fixtures can be recorded again (the API key is at its usage limit until 2027-01-01).

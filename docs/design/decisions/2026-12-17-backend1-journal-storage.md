---
date: 2026-12-17
session: backend1
topic: Journal storage and messages (J1); drafts are never read
files: [server/migrations/0033_journal.ts, server/core/journal.ts, shared/messages.ts, shared/protocol.ts, docs/design/arcs.md]
---
- **Drafts are private and unread (Azia):** no AI or code reads a draft: no scoring, no keyword checks, no logging.
  - A draft is only stored, sent back to its owner, exported and deleted.
  - Only a piece the player shares with their buddy is read (J4).
- **Migration 33:** `journals`, `journal_entries`, `journal_prompts` (the PM's allocation: delete 31, events 32).
- **Messages, agreed with client:**
  - Server → client: `journal` (whole, to its owner only), `journalSaved {entryId, updatedAt}`.
  - Client → server: `journalSave {entryId?, title, body, promptId?}`, `journalDelete {entryId}`.
  - Refusals: `error journal_refused` (`no_journal`, `not_found`, `too_many`).
  - The buddy's answer to a shared piece is the entry's `response` field (J4).
- **Limits:** title 120 characters, body 20,000 characters (JS string length), 200 entries.
  - A shared piece can't be edited, but can be deleted.
  - Only `journalSave` may be larger than 4 KB on the wire, up to 64 KB.
- **Account data:** the export includes all three tables; delete removes them.

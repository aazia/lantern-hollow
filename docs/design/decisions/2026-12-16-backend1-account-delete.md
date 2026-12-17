---
date: 2026-12-16
session: backend1
topic: Delete my account, code-only anonymisation for launch
files: [server/core/account-delete.ts, server/town.ts, server/migrations/0031_deleted_accounts.ts]
---
- **Asking:** `deleteAccount {confirm}`, where confirm is the living settler's name (case and spaces ignored), or
  "DELETE" when there's no living settler.
  - On success: `accountDeleted`, then every socket of theirs closes with 4007.
  - Otherwise: `error delete_refused` (`mismatch` | `failed`).
- **Deleted outright:**
  - every life's player row; survival (bag), camp, ghost, bedside;
  - their conversation lines and chat; deals, notes, trust;
  - what NPCs noted about them, bonds with them; bug reports, care alerts;
  - an NPC on its way to visit them; internal bookkeeping.
- **Kept, unlinked:**
  - memorial trees (unnamed);
  - NPC memories, episodes, gossip and the Forum, anonymised as "a drifter";
  - reports by or about them (moderation, tagged `deleted:<hash8>`);
  - AI cost rows (no player).
- **Anonymisation is code only for launch (Azia):** whole-word name replacement across every text column of every
  table, plus email and id replacement, then a scan that must find nothing. Any hit rolls the whole deletion back
  and logs `account_delete_failed`. The AI paraphrase pass comes after launch.
- **By salted email hash only** (`deleted_accounts`):
  - that it was deleted, so a restore re-applies it;
  - whether it was banned, so the ban survives a fresh sign-up (PM).
  - The salt is random, made once per world, and kept in meta.
- **Audit:** `account_deleted` with counts, under the hash tag.
- **Guard test:** every table with a player-id column must be deleted or unlinked on purpose.

---
date: 2026-12-16
session: backend1
topic: Export my data
files: [server/core/account-data.ts, server/town.ts, server/worker.ts, wrangler.toml]
---
- **The download:** `GET /me/export` returns a JSON file of everything tied to the asker's account, every past life
  included (`archived_email`). Allowed once an hour, written to the audit log, and logged with no content.
  - The Worker routes `/me/*` with the verified identity, like `/ws` and `/admin/*`.
- **What's in it:**
  - the account and settler rows, survival, camp, ghost, bedside and memorial;
  - gifts, notices, their NPC conversations line by line, their own chat lines and the episodes they took part in;
  - deals and trust, what NPCs noted and remember about them, NPC bonds with them;
  - their AI cost rows and their bug reports;
  - reports they made, with only their words and the outcome.
- **What's left out, and why:**
  - moderation and care records about them (bans, report pauses, wellbeing alerts: Azia only);
  - reports about them;
  - other players' chat in report snapshots;
  - internal bookkeeping (idempotency, outbox, mind-heard);
  - transient chess seats;
  - NPC-to-NPC talks and the director's log, which only list who was nearby.
- **Guard:** a unit test fails when any table with a player-id column is neither exported nor excluded with a reason.

---
date: 2026-12-16
session: backend1
topic: Backups to R2 and a tested restore
files: [server/core/backup.ts, server/backup-store.ts, server/town.ts, wrangler.toml, tools/backup/restore-check.ts]
---
- **Format:** gzipped JSON lines (a header with the schema version and every table's and index's CREATE statement,
  then each table's columns and rows), taken inside one transaction. Platform tables (`sqlite_…`, `_cf_…`, the local
  simulator's `__…`) are left out.
- **When:** nightly from 3 am New York in the Durable Object's alarm, retried after 30 min on failure (not through
  the AI job queue, which is shaped for AI work); before any migration; by hand before every production deploy
  (`POST /admin/backup?why=predeploy`).
- **Kept:** 30 daily, 12 monthly, 10 of each other kind, pruned by the nightly run.
- **Restore** rebuilds every table from the backup's own schema in one transaction, then runs the migrations (an
  older backup comes back at today's schema), then boots the town afresh and drops every connection (4006). Only
  where `RESTORE_ALLOWED = "on"`: dev and staging; never production except by hand for a disaster.
- **Proof:** `npm run backup:restore-check` restores a lived-in dev Town into a fresh one and compares every table's
  rows and checksums, then a settler reconnects and talks; it runs in CI's server-e2e job.
- **Buckets:** `lantern-hollow-backups-staging` (approved by Azia; waiting for R2 to be enabled on the account),
  production's at launch. Point-in-time recovery: documented in the runbook, not wired.

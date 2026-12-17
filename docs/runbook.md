# Lantern Hollow runbook

What to do when something needs doing by hand. Each section says when, what, and how to check it worked.

## Backups and restore (backend.md §20.9)

**What runs by itself**
- **Nightly:** after 3 am New York time the Town backs its whole SQLite up to R2:
  `backups/<world>/daily/YYYY-MM-DD.jsonl.gz`. On the 1st it also keeps `backups/<world>/monthly/YYYY-MM.jsonl.gz`.
  It keeps 30 daily, 12 monthly and 10 of each other kind. A failed night logs `backup_failed` and is tried again
  half an hour later; a good one logs `backup_done`.
- **Before any migration:** when a deploy brings a newer schema, the Town backs up first, as
  `backups/<world>/premigrate-<from>-<to>/…`, then migrates.
- A backup is gzipped JSON lines: a header (world, time, schema version, every table's and index's CREATE
  statement), then each table's columns and rows. Readable with `gunzip -c`.

**Where:** R2 bucket `lantern-hollow-backups-<env>` (staging now; production at launch). R2 encrypts at rest.
Locally, wrangler dev simulates the bucket under `.wrangler/` (nothing real).

**Before every production deploy:** take one by hand, as Azia (admin), and note its key:
`POST /admin/backup?why=predeploy` → `{ key, bytes, tables }`.

**List them:** `GET /admin/backups` (this world), `GET /admin/backups?world=*` (all).

**Restore** (replaces the whole world; every connection drops and clients reconnect into the restored one):
1. Only where `RESTORE_ALLOWED = "on"` (dev, staging). On production it is off: for a real disaster, set it for
   that one deploy, restore, and set it off again.
2. Take a backup of the current state first (`POST /admin/backup?why=manual`), so the restore can be undone.
3. `POST /admin/restore` with `{ "key": "backups/…" }` → `{ rows, tables, schema: { from, to } }`. An older backup is
   migrated up to today's schema as part of the restore.
4. Check: log in as a settler you know; they're there, and an NPC answers.
Every backup and restore by hand is in the `audit_log`.

**Proof that restore works:** `npm run backup:restore-check` (also in CI, server-e2e job): a lived-in dev Town is
backed up, restored into a fresh Town, every table compared (rows and checksums), and a settler from the first
reconnects to the second and talks to Hank. It writes `reports/restore-check.md`. backend.md asks for a monthly
restore of last night's real backup into staging: do it with the steps above, against staging.

**Second layer (not wired):** Cloudflare's point-in-time recovery for SQLite Durable Objects can roll a Town back to
any moment in the last 30 days. Check the current API in Cloudflare's own docs before relying on it; it would be
used only if R2 backups were lost too.

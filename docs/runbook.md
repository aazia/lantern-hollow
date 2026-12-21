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

**Where:** R2 buckets `lantern-hollow-backups-staging` and `lantern-hollow-backups` (production), made 2026-12-17.
Retention is the code's own (above), so the buckets have no lifecycle rule. R2 encrypts at rest.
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

## Deploying production (engineering.md §19.8)

Production is `[env.production]` in wrangler.toml (the Worker `lantern-hollow`, world `hollow`). It is deployed only by
the **deploy-production** workflow, never from a laptop.

**Before the first deploy (Azia):**
1. The address is `lantern.aziiia.com` (the `aziiia.com` zone is on this account; `routes` in `[env.production]` has it
   as a Custom Domain, whose DNS record Cloudflare makes on the first deploy).
2. Set up Cloudflare Access on it (email one-time codes, free up to 50 users). Put its team domain and the application's
   AUD tag in `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. Until both are set, identity is refused (503): a premature deploy
   fails closed.
3. Create the R2 bucket `lantern-hollow-backups`.
4. Set the Worker's secrets (`wrangler secret put … --env production`): `INTERNAL_SECRET` (fresh random),
   `ANTHROPIC_API_KEY` (the production key, $120/month Console limit), `ADMIN_EMAIL` (hers), `GITHUB_ISSUES_TOKEN`.
5. In GitHub → Settings → Environments, create `production` with herself as required reviewer. Give it a secret
   `CLOUDFLARE_API_TOKEN` (a token scoped to editing Workers on this account only, not the all-access one) and a
   variable `PRODUCTION_URL` (`https://lantern.aziiia.com`).

**To deploy:**
1. Actions → deploy-production → Run workflow (on main), with a one-line reason.
2. The checks run; then the deploy waits for Azia's approval in GitHub.
3. Deploy, then `tools/smoke/production.mjs`. Everything must send you to the Access login, and a forged token must
   get nothing.
4. If the smoke test fails, the workflow rolls back to the version before (`wrangler rollback`) and smoke-tests that.
5. After a good deploy, log in and play for a minute: talk to an NPC, check `/admin/ops-alerts`.

**Rolling back by hand:** `npx wrangler rollback --env production --message "<why>"` (to the version before), or
`npx wrangler versions list --env production` and roll back to a given id. Code only: the world's data stays.
Migrations are additive only, so older code runs on the newer schema. Its `migrate()` skips, because the database is
already ahead. For data, see "Backups and restore" above.

**Rollback drill (on staging, before the first production deploy):**
1. Deploy version N to staging.
2. Deploy N+1, the main that brings the next real migration. Never a made-up drill migration: it would set staging's
   schema version past it, and the real migration with that number would then be skipped there.
3. `wrangler rollback --env staging`. `npm run smoke:staging` must pass, and Azia (or the PM) plays briefly.
4. Deploy N+1 again: the migration is not run twice.
5. Record the times and anything surprising here.

**Drill run 2026-12-17 (backend1), staging, with migration 36 (#468):**
- **18:36 UTC:** deployed N, 29d7c39f (schema 35), as version f3672c02. Smoke 15/15.
- **18:37:** deployed N+1, e196652f (schema 36), as version 51df4f42. Smoke 15/15. Cron watchdogs at 18:38–18:40 were
  ok, so the Town DO booted and migrated.
- **18:41:** `wrangler rollback f3672c02 --env staging`. Smoke 15/15. N ran on schema 36: cron watchdogs at 18:42–18:45
  were ok, with no exceptions and no `watchdog_failed` (`migrate()` skips a newer schema).
- **18:45:** re-deployed N+1 as version 4ed304d7. Smoke 15/15. Staging ends on main.
- **Surprises:**
  - `wrangler rollback` asks for confirmation even with `--yes` in a non-interactive shell, but went through anyway.
    Check with `wrangler deployments status --env staging`.
  - The watchdog's DO logs don't show in the Worker's `wrangler tail`. Proof of a good boot is the scheduled event
    with outcome ok and no `watchdog_failed` line.
  - Not checked: playing N by hand on schema 36 (the password stays with Azia); she can do it whenever she likes.

## Proximity voice (plan A)
Voice runs on Cloudflare Realtime (SFU and TURN). It is **off** until two things are true: the `VOICE = "on"` var is set for that world, and all four secrets exist. Without either, the game works as before and `welcome` carries no `voice` flag.

- **Secrets** (set by Azia with `wrangler secret put`, per environment; never in git, never printed): `CF_REALTIME_APP_ID`, `CF_REALTIME_APP_SECRET` (a Realtime SFU app), `CF_TURN_KEY_ID`, `CF_TURN_KEY_TOKEN` (a TURN key). Only the Worker uses them; the browser asks our server, which asks Cloudflare.
- **Cost** (Cloudflare's pricing, checked 21 Dec 2026): $0.05 per GB of egress after the first 1,000 GB a month, which SFU and TURN share. Traffic into Cloudflare is free, and TURN is free alongside the SFU. Worst case at the 50-account cap, everyone talking all the time, is about 324 GB a month, so it should stay at $0.
- **Usage alert (set this up before turning voice on):** in the Cloudflare dashboard, add a notification for Realtime usage at **100 GB** in a month, a tenth of the free allowance, so a bug or abuse shows up long before it costs anything. Check the month's Realtime egress in the dashboard's billing page the first week. If it climbs, `VOICE` off is the switch (everything else keeps working).
- **What is kept:** no audio, ever. `voice_log` keeps who joined, who started and stopped talking and who was in earshot, for 14 days, for reports. A voice ban (`voice_bans`) closes voice only, not text.
- **The voice notice** shown to players ("voice is not recorded or monitored") is in A5 and must stay true: do not add recording or listening without changing it first.

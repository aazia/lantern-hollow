---
date: 2026-12-17
session: backend1
topic: The production environment, approval-gated deploys and rollback
files: [wrangler.toml, .github/workflows/deploy-production.yml, tools/smoke/production.mjs, docs/runbook.md]
---
- **Gap (from backend2's v1 audit):** wrangler.toml had no production environment.
- **Decision (plan approved by the PM):** `[env.production]` is the Worker `lantern-hollow`, world `hollow`.
  - **Settings:** live AI, `HARD_DAILY_USD = 12`, invites on, R2 backups and the watchdog cron.
  - **Left out:** no dev identity, no restore, no chess.
  - **Fails closed:** with no domain and Access set up yet, identity is refused with a 503.
- **Deploys:** only through the deploy-production workflow. It is started by hand from main, and its deploy job waits
  for Azia's approval (the GitHub `production` environment). Then the checks, the deploy and the smoke test (everything
  behind Access).
- **Rollback:** a failed smoke test rolls back to the version before automatically. Migrations stay additive only, so
  the older code runs on the newer schema (its `migrate()` skips). A disaster restore is its own deliberate deploy (the
  runbook).
- **Rollback drill:** on staging before the first production deploy, using the next real migration, never a made-up
  one, which would push staging's schema version past the real migration with that number.
- **Azia, before the first deploy:** the domain, the Access app, the R2 bucket, the secrets, the GitHub environment with
  herself as reviewer, a scoped Cloudflare token (not the all-access one), and Actions billing.

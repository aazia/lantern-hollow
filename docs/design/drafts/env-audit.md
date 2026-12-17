# Staging vs production: audit for launch (engineering.md §19.8–19.9)

Backend-2, 2026-12-16, for LAUNCH-PLAN §7 ("Staging and production environments separate; approval-gated production
deploys; pre-deploy backups; rollback tested"). Read from the repo on main (`wrangler.toml`, `package.json`,
`.github/workflows/`, `server/`); no Cloudflare calls were made. **Blocker** = must be fixed before friends play on
production. Owners are suggestions for the PM.

## Already true
- Staging is its own Worker (`wrangler.toml:44–48`, `name = "lantern-hollow-staging"`), so it has its own Durable
  Objects and data: it can't touch another environment's world. Its `WORLD_NAME` is `preview` (local: `local`).
- Staging has a hard cap on all AI spend, $1 per New York day (`HARD_DAILY_USD`, `wrangler.toml:70`), and no GitHub
  token, so the Well-keeper files nothing from it.
- The Worker refuses every request without `INTERNAL_SECRET` (`server/worker.ts:41`), and admin routes check the
  identity server-side (`server/worker.ts:39`, `isAdmin` in `server/identity.ts:128`).
- Real identity is the Cloudflare Access JWT (`server/identity.ts:34–36`); without `ACCESS_TEAM_DOMAIN` and
  `ACCESS_AUD` the Worker answers 503, never a guess.
- In-game budgets and Azia's key limits are verified (#352; hosting.md §13.4).

## Gaps

| # | §19.8/19.9 asks | On main today | Gap | Owner | Blocker |
|---|---|---|---|---|---|
| 1 | `[env.production]` with its own bindings, secrets and DO namespace | `wrangler.toml:2`: "added in P15" | No production Worker, vars, secrets or DOs exist yet | backend1 (deploys) | **Yes** |
| 2 | Staging and dev can never be exposed as production | The top-level config is `lantern-hollow-dev` with `DEV_IDENTITY = "true"` and `ADMIN_EMAIL = "admin@dev.local"` (`wrangler.toml:3,37–38`); it sets no `workers_dev`, which defaults to true | A bare `wrangler deploy` (no `--env`) publishes the dev config on a public workers.dev address, where `?as=admin` signs in as `admin@dev.local` and gets Azia's admin view. Fix: `workers_dev = false` at the top level, and honour `DEV_IDENTITY` only on localhost in `server/identity.ts` | backend1 (urgent, PM sent it) | **Yes** |
| 3 | Access in front of staging; admin = Azia only | Staging uses the shared password gate (`server/gate.ts`) plus `DEV_IDENTITY`, so `?as=admin` works for anyone with the password | Everyone with the staging password is admin. Known until Access (P5) | backend1 / Azia (Access) | For inviting friends to staging, yes; production uses Access |
| 4 | Merge → CI green → staging deploy → approval → production | `.github/workflows/` has `ci.yml` and `decisions-join.yml`, neither deploys; `package.json:31` has only `deploy:staging` | No automatic staging deploy, no approval-gated production job, no `deploy:prod` | backend1 | **Yes** |
| 5 | A backup before every production deploy; daily backups; restore tested | Nothing in the deploy path; backups in progress (backend1) | No pre-deploy backup hook; no tested restore | backend1 | **Yes** |
| 6 | Rollback is one command; migrations reversible or preceded by a backup | Worker versions can roll back; DO SQL migrations (`server/migrations/`) are forward-only, with no `down()` | Rolling back the code over a migrated database isn't safe; the rule must be backup-then-migrate, with a written and tested restore (runbook) | backend1 + backend2 (migrations) | **Yes** (with 5) |
| 7 | Feature flags: ship dark, turn off instantly | Only `CHESS` is an env var (`wrangler.toml:41`); the director's post-launch hooks are `enabled: false` in code (`src/sim/config.ts:259–261`) | Turning a big feature off needs a deploy. Suggest env vars (or an admin setting) for big features | backend2 (sim flags) / backend1 (env) | No |
| 8 | Deploy at quiet times; warn players in-world ("The air feels strange…") | No warning message or deploy notice in the code | Players get no warning; reconnect already resumes | backend1 + client | No |
| 9 | Secrets per environment, never in code | Staging's list is a comment (`wrangler.toml` after line 70) | No one checklist for production. It needs `INTERNAL_SECRET`, `ANTHROPIC_API_KEY` (its own key, $120/month Console limit), `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, Azia's real `ADMIN_EMAIL`, `HARD_DAILY_USD = "12"`, `DEV_IDENTITY` unset, `LLM_MODE = "live"`; `GITHUB_ISSUES_TOKEN` optional | backend1 | **Yes** (part of 1) |
| 10 | Least privilege: the deploy token covers this project only | The token sessions deploy with is account-wide | Create a project-scoped deploy token for CI and sessions | Azia (PM taking it to her) | Before automatic deploys (4) |
| 11 | Staging uses a separate AI key with a small limit | Staging reads `ANTHROPIC_API_KEY` as its own secret | Make sure it's the $35/month staging key, not the production one, and that dev/eval runs use the $25/month key (Azia, 2026-12-16) | Azia | Yes (before production's key exists) |

## Order that clears the blockers
1. Gap 2 now (it is live risk the moment anyone runs a bare deploy).
2. `[env.production]` with the secrets checklist (1, 9) and Access (3), Azia's keys (11).
3. Backups with a tested restore (5), then the deploy workflow with a pre-deploy backup and an approval step (4, 6),
   on a project-scoped token (10).
4. After launch is safe: flags as env vars (7), the in-world deploy warning (8).

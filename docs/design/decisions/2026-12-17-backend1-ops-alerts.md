---
date: 2026-12-17
session: backend1
topic: Ops alerts in the admin view, and a watchdog cron
files: [server/core/ops-alerts.ts, server/migrations/0034_ops_alerts.ts, server/worker.ts, wrangler.toml]
---
**Decision.** Ops alerts (§19.10) are rows in `ops_alerts` (migration 34), shown at `/admin/ops-alerts`
apart from wellbeing alerts. They carry numbers and ids only, never player text. A repeat of an unseen kind
within 6 hours bumps a count instead of adding a row. A Worker cron every 5 minutes is the watchdog: the
Durable Object's alarm drives the tick, so it can't report its own stop. Over 3 minutes stale raises
`tick_stalled` and re-arms the alarm.

**Why.** One place for everything Azia should know about the running world, cheap (the cron is free), and
safe to push later because nothing in it is a player's words.

**Open.** How alerts reach Azia beyond the admin view (a GitHub issue, Cloudflare email, or something else),
and whether a wellbeing alert sends a text-free "an alert is waiting" push. That is Azia's to decide, via the PM.

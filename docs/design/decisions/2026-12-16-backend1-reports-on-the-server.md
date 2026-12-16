---
date: 2026-12-16
session: backend1
topic: Reports to the wishing well on the server (specs/trials.md §1–2)
files: [src/sim/reports.ts, server/core/reports.ts, server/migrations/0018_reports.ts, server/admin.ts, shared/messages.ts, src/net/client.ts]
---
- **Protocol:** `report {playerId, reason ≤ 500}` → `reportDone {replyTo}` or `error report_refused {reason}`, to the
  reporter only. The reported player is never told and nothing shows in the world. `NetClient.report(playerId, reason)`.
- **Who:** only about someone you **shared a place with in the last 7 days**: both online within **20 m** at a server
  tick (table `together`, noted at most once a minute per pair). [DEFAULT, PM]
- **Limits:** 3 reports per reporter per 7 days; one open report per reporter about the same player; a retry of the
  same message is the same report. Rate bucket `report` (2, then one per ~50 s).
- **Stored:** reporter, reported, reason, time and a snapshot: where both were, the last 30 minutes of public `say`
  chat said within 25 m of either, and camps either pitched in that window. Never whispers, journals or NPC talk.
- **New retained data: public chat is kept 7 days** (table `chat_log`) so reports can show what was said, then purged
  by a once-a-day purge (tested). [DEFAULT, Azia to confirm] It belongs in the privacy notice (accounts.md §17 step 4:
  "what's kept").
- **Whispers are never stored,** so harassment by whisper can't be evidenced: the reporter's reason is the only
  record. [DEFAULT, Azia to confirm]
- **Wellbeing (§16.10):** in Azia's view, a reason or chat line that sounds like wanting to die or self-harm, or comes
  from a player with a wellbeing alert in the window, shows as "[hidden: wellbeing]". Such a report is flagged and
  can never go to a trial.
- **Azia's view:** `GET /admin/reports` (open first, with names: names only here, §15) and
  `POST /admin/reports/:id {action: dismiss | dismiss_bad_faith | warn {text} | ban}`. Each decision goes to the
  audit log by id only (no names, no reason). Logs carry report ids only; chat text is never logged.
  - **warn:** her words, shown once on their next arrival as a `notice` from **The Upper Years**.
    [DEFAULT, Azia to confirm the sender and wording]
  - **ban:** account off; open connections close with code 4003 "this settler has left the hollow", and connecting again opens and closes at once the same way.
    No leaving-at-night scene in v1. [DEFAULT, Azia to confirm the wording]
  - **dismiss_bad_faith:** the reporter can't report for 30 days (trials §8).
- **Migrations:** ids must run 1..N with no gaps (a test now checks it): a skipped id would never run once a later
  one had.

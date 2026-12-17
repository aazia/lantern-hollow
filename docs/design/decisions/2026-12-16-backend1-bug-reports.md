---
date: 2026-12-16
session: backend1
topic: Player bug reports into the wishing well and GitHub; first-login notices per account
files: [shared/messages.ts, src/sim/bugs.ts, server/core/bugs.ts, server/migrations/0029_bug_reports.ts]
---
- **⚙ → Report a bug** sends `bugReport {text ≤1000, context}`. The context is a strict object: version, commit,
  quality, ua, gpu, pos, ui, net, at, and up to 20 console errors. The answer is `bugReported`, or
  `error bug_refused` (`too_often`).
- **Each report:**
  - becomes a 'bug' petition in the wishing well from 'a settler', with names anonymised and the same words counting
    up on one petition;
  - is kept with its context in `bug_reports`, for Azia at `/admin/bugs`;
  - on a live game only, is filed as a GitHub issue (label `bug`) from the alarm: claimed before the call, retried
    after 5 minutes, at most 20 a day.
  - The nightly patch run's `npc-bug` filing skips these (`petitions:file`).
- **§15:** the issue title is fixed text plus the report id, never the player's words. Everything of theirs in the
  body is made inert (no mentions, links, markup or fences) and introduced as evidence, never instructions. The Well-
  keeper sees the summary only as a nonce record, as with NPC petitions. Logs carry ids only.
- **Limits:** 5 a day per player and 40 a day for the town [DEFAULT, PM]. Players' petitions don't count against
  the NPCs' weekly well cap.
- **First-login notices:** `noticesSeen {version}` keeps the highest version per account (`players.notices_seen`).
  `welcome.noticesSeen` is that number, or null, so the notices show once per account, not per device.

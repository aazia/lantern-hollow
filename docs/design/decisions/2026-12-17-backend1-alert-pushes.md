### 2026-12-17 · backend1 · Alerts pushed to Azia (ops alerts part 3)
- **Azia's choice:** each ops alert also files a GitHub issue, which GitHub emails her. At most one per kind per 6
  hours, carrying numbers only (ids and any strings are dropped). Live only.
- **Wellbeing ping:** every wellbeing alert (dialogue or a shared journal page) sends a ping, at most once an hour,
  whose title and body are only "A wellbeing alert is waiting in the admin view". It never carries player text or
  names.
- **Into a private repo only:** the game repo went public on 2026-12-17, so its issues are public. Pushes go only to
  `ALERTS_REPO`, a private repo of Azia's; the code refuses the game repo and anything that isn't `owner/name`.
  Without it nothing is pushed, and the admin view still has everything.

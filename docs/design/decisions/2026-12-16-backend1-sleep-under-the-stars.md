---
date: 2026-12-16
session: backend1
topic: Sleeping under the stars on the first night (survival.md §16.2)
files: [server/core/town-core.ts, shared/messages.ts]
---
- A pitched tent is a claim until the next dawn. Found in the staging smoke test: a new settler couldn't A → Sleep
  on their first evening ("sleep in your own tent"), and closing the tab didn't put them to bed either.
- **Now (PM's default, [Azia to confirm]):** at your own claim before dawn, A → **Sleep under the stars** works like
  the tent: the same log-off and save, and you wake on the ground at the middle of your claim. `slept` carries
  `underStars: true` so the client can say so. The tent's comforts (the pantry) wait until it stands. Closing the tab
  at night also puts you to bed at your claim now.

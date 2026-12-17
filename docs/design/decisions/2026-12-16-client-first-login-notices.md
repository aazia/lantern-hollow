---
date: 2026-12-16
session: client
topic: The first-login notices, before settler creation (launch PR B)
files: [docs/design/accounts.md, docs/design/drafts/notices.md]
---
- Three screens, one Continue each, after the 18+ question and before creating a settler (accounts.md §17 step 4):
  where your words go (Anthropic's AI service; stored on the game's server; what's kept; export and delete; "a
  drifter"; 18+), "People talk here" (overhearing, gossip, /w), and "One promise" (§16.10). Wording is copied from
  docs/design/drafts/notices.md until Azia edits it there; its [OPEN] questions are with her.
- "The longer version" opens in place on the first screen (the deletion facts from backend.md §20.10 and the 90-day
  logs), instead of a separate privacy page.
- Seen once per device for now (localStorage, NOTICES_VERSION); per account once backend's `noticesSeen` lands
  (PR C). Raising NOTICES_VERSION shows them to everyone again.
- ⚙ → "Privacy and data" shows the first screen again on its own. The game's keys sleep while a notice is open.

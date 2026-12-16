---
date: 2026-12-16
session: backend1
topic: Content levels, PR 1 (adults and young players in one hollow): the level from the stated age
files: [server/migrations/0025_content_level.ts, src/sim/content-level.ts, server/core/levels.ts, server/admin.ts]
---
- **Each player is 'adult' or 'young' (13–17), from the age they give at sign-up only** (Azia). Kept as a band,
  '13-17' or '18+', never a birth date. **Under 13:** a kind "not yet", no account, nothing stored (US COPPA).
- **Fail safe:** no age given, or anything unknown, is young. Everyone is young until they give an adult age; nothing
  changes for anyone until the filters (PR 2 on) land.
- **Azia can only make someone stricter:** `POST /admin/players/:id/level` with 'young' holds a player to the young
  rules; 'adult' lifts her hold, and their stated age still decides. Nothing makes a 13–17 band adult. Audited.
- **A new life after final death is the same person:** the band and any hold carry over.
- **The welcome says only `you.canWhisper`** (adults), never the age or band, and nothing about anyone else.
- **Not yet:** client's sign-up age step calls `levels.declareAge`; the level reaches prompts and filters from PR 2.

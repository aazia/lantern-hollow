---
date: 2026-12-16
session: backend1
topic: Three lives before final death (survival.md §16.6)
files: [src/sim/ghost.ts, server/core/town-core.ts, server/migrations/0026_lives.ts, shared/messages.ts]
---
- **Each settler has three lives** (Azia). A death nobody saves you from at the bedside costs one and makes you a
  ghost, as before; losing the third is final death at once, with no ghost, and the memorial tree.
- **The 5-day ghost clock stays:** a ghost not back in time dies for good, whatever lives are left.
- **The 7-day re-death rule is gone** (it guarded against cheap deaths; three lives does that now).
- **Lives never come back.** A new person after final death starts with three.
- **Protocol:** `welcome.you.lives {left, of}`; `ghost.livesLeft`. Only the player sees theirs (client: three
  lanterns on the HUD). Migration 26 (`players.lives_left`, default 3).
- **Mushroom knowledge** goes only at final death, leaving a hunch (backend2's `finalDeath` in src/sim/fungi.ts),
  never on a death that leaves lives.

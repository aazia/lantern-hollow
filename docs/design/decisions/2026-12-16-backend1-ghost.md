---
date: 2026-12-16
session: backend1
topic: The ghost state on the server (survival.md §16.6), PR B of near death
files: [src/sim/ghost.ts, server/core/ghosts.ts, server/migrations/0021_ghost.ts, server/core/town-core.ts, server/admin.ts, shared/messages.ts]
---
- **Dying:** starving while you play (30 min at zero hunger) makes you a **ghost where you fell**. Conversations end;
  tent, bag and friendships are kept. Offline hunger still never kills (it stops at near death → the bedside scene).
  Creatures, poison and hostile NPCs as causes come later; the cause is recorded.
- **As a ghost:** you move and chat with players, who see you as a shimmer (`ghost: true` in the snapshot). Every
  action except reaching is refused ("your hand passes through it"); NPCs can't hear you (`error ghost`) and don't
  start conversations; creatures don't notice you; hunger stops. No bedside scene while a ghost. NPCs far along the
  awakening arc seeing ghosts comes after launch.
- **Embodiment:** A → reach (`act {type:'reach'}`) is one practice attempt, counted at most once per 20 s
  (backend2's rule: 360 attempts, about 2 hours of play, steps touch → nudge → hold → use). Answered by
  `ghost {state, msLeft, lastDay, step, stepUp, progress}`. [DEFAULT, Azia to confirm the length]
- **Return:** where you stand, hunger 15 (weak and hungry, above the starving band), each skill down a fifth
  (backend2's `loseSkills`), weak for 10 minutes as after the bedside scene. [Azia to confirm the −20%]
- **The window:** 5 days. Whether it runs while the ghost is offline is config (`GHOST.clockWhileAway`): `runs`
  (real days, as §16.6 reads) [DEFAULT, Azia to confirm] or `paused` (only while playing). What happens when it runs
  out, and dying again soon after returning, is final death (PR C, waiting for Azia's answers): until then the ghost
  simply stays a ghost.
- **Azia's view:** `GET /admin/deaths` lists every death with name, cause, place, time and how it ended. Logs carry
  ids only. Nothing is pushed to other players beyond the shimmer.
- **Words:** death, ghost, steps and return texts are characters' (content/cast/near-death/words.json); the client
  shows them.
- **Migration 21** (`ghosts`); 20 is backend2's deals.

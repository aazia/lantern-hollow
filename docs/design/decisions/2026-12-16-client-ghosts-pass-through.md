---
date: 2026-12-16
session: client
topic: Ghosts pass through solid things
files: [src/player/move.ts]
---
- **Everyone is stopped by solid things except ghosts** (Azia). Which things are solid is visuals' list; small
  plants stay walk-through for everyone.
- **A ghost's own movement has no colliders.** The world's edges still hold: the core's pushOut keeps you in the
  corridor even with no colliders. The movement core is unchanged, so the goldens are unchanged. Back in your body,
  the first step pushes you out of whatever you're standing in.
- **The server does the same** (backend1): its movement check skips the world's colliders for a ghost, so ghosts
  aren't pulled back. That lands first; the client follows.
- **Other players' ghosts** need nothing in src/player/others.ts: settlers are drawn at the server's pose, with no
  collision on the client.
- NPCs are unaffected. Inside a stem or trunk the camera just passes through (visuals: front faces only). A ghost can
  step off a bridge's side into the river; ghosts can't be hurt (the PM, visuals).

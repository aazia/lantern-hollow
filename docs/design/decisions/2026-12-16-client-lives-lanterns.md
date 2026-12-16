---
date: 2026-12-16
session: client
topic: Three lives on screen, as lanterns
files: [src/ui/lives.ts, src/player/online.ts, src/ui/style.css]
---
- **Lives show as a row of small lanterns by the stomach chip** (bottom left), lit for each life left and dark for
  each one lost (backend1's #303: `welcome.you.lives {left, of}`, `ghost.livesLeft`). Only you see yours. No
  number on screen: a plain title and screen-reader label ("Lanterns: 2 of 3 still lit").
- **A death puts one out with a short fade, once**; the ghost's repeated updates don't restart it. Reduced motion:
  no flicker and no fade.
- **As a ghost the lanterns stay, and the clock is the existing days-left line** (`#ghostLine`, top left); no second
  clock was added.
- **Hidden** solo, when the server sends no `lives`, between lives (the final card, making a new person) and after
  final death; the new person's welcome brings three again.

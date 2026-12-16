---
date: 2026-12-16
session: client
topic: Being a ghost on screen
files: [src/ui/ghost.ts, src/ui/ghost-look.ts, src/player/others.ts, src/ui/actions.ts]
---
- **Dying** (survival.md §16.6, backend1's #257): a quiet full-screen card in characters' words ("You died here."),
  closed by any click or key; only when it has just happened, never on arriving as a ghost. The cursor stays.
- **Being a ghost:** a pale, cool veil over the world and a small line with the days left ("One day left." on the
  last). A offers only **"Reach for it"** (`act reach`); a new step's words come as a note. How far you've come shows
  only as a glow at the screen's edges that brightens; **never a number** (skill numbers are never shown).
- **Other ghosts** (`ghost: true` in snapshots) are drawn see-through with a slow pulse; chat with them still works.
- **NPCs who can't see you:** talk's `error ghost` is a line in the talk box ("{name} doesn't seem to hear you.").
- **Returning:** characters' returned card and warning; the veil and line go.
- **The look is a placeholder** (the PM): every value is in src/ui/ghost-look.ts, for visuals to own.
- **The two short lines** (`daysLeft`, `unheard`) are read from content/cast/near-death/words.json when there
  (backend1's #262, characters' words), with placeholders until then. [DEFAULT, Azia to confirm]
- **Final death** (PR C) waits for Azia's answers; not built.

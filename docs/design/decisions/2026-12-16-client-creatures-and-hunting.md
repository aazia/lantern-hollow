---
date: 2026-12-16
session: client
topic: The server's creatures in the world, and A → Hunt
files: [src/npc/wild.ts, src/ui/actions.ts, src/ui/survival.ts, src/player/online.ts]
---
- **Drawn from the server** (backend1's #223): every creature in your own snaps (within ~60 m) and `creatures`
  updates, each built from its species' genome (content/creatures/<species>.json) and its own DNA with visuals'
  `buildCreature`, so individuals differ (colour, size, a missing part, an odd eye). DNA is kept from the first time
  you see one. A snap without creatures changes nothing. Unknown species are skipped. Solo, none are drawn.
- **Moving:** walked along the server's `motion` on the server's clock. `alt` is height above the ground; in water a
  negative alt is depth below the surface, never through the bed (as spawns.json
  defines it; confirmed by backend1).
- **Clips:** visuals' mode → clip table (their `clipForMode` replaces the local copy when it lands); a clip the kits
  don't have yet falls back to the plan's moving or resting clip. Alert turns the head to watch you.
- **Gone:** visuals' vanish timings (hunted 0.9 s with a spore puff and the curl, left 1.5 s walking on, died 2.5 s),
  fading each creature's own copies of its materials, then removed. Until the kits have `curl`, a hunted one folds
  down by scale over 0.6 s.
- **A → "Hunt the <creature>"** (e.g. "Hunt the thistlehound"): offered on land with the knife in your bag and a
  creature within 2.5 m (the server's reach). The server decides; its refusal reads as a plain note ("It got away.").
  A hunt shows "You caught the <creature>.", what you found, and on a level-up "Your hands are surer at hunting now."
  (never a number).

---
date: 2026-12-16
session: visuals
topic: A clip for every server creature mode; hunted creatures curl up and fade
files: [content/plans/index.json, content/plans/*.json, src/creatures/modes.js, tools/blender/plans/*.py]
---
- Every wild body plan has a clip for each server mode (src/sim/creatures.ts: idle, wander, graze, flee, stalk,
  sleep, alert), mapped in content/plans/<plan>.json `modeClips` and read with `clipForMode(plan, mode, genome)`
  (src/creatures/modes.js). New clips: run/dart/shrink (flee), graze/peck, sleep, alert, curl. Agreed with backend2
  (alert, dash-freeze-scan flee in #225) and backend1 (no hit or death event; gone {why}).
- Small animals read as small by quick short steps, a level body and stop-start movement: the slow hexapod gait is a
  back-to-front ripple, one leg at a time; flee is short dashes with alert freezes (the server's timing). The client
  turns the head toward the nearest player while alert.
- Nothing is ever shown dying (§5.3b, §18): on gone 'hunted' the plan's `goneClip` (curl, a soft fold-down as if at
  rest) plays once while the creature fades in a puff of spores; 'left' fades as it walks on; 'died' fades in place.
  Timings in content/plans/index.json `vanish`, read with `vanishFor(plan, why)`.
- The slug cannot run: its flee is `shrink` (it draws in). The luna moth rests with its wings spread flat, as real
  luna moths do.

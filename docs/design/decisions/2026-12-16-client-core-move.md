---
date: 2026-12-16
session: client
topic: The player's movement as a pure fixed step (architecture step 3)
files: [src/core/move.ts, src/player/move.ts, src/player/dive.ts, src/main.ts]
---
- **src/core/move.ts** is the player's movement as a pure step: state and intents in, events out (walking, turning,
  jumping, crouching, swimming, diving and surfacing). It runs on **fixed steps of 1/60 s of core time**
  (engineering.md §19.2-8); the frame loop adds real time to an accumulator and runs whole steps (at most 8 a frame).
- **The dive and surface switch** happens after **0.65 s of core time (39 steps)**, no longer on a real 650 ms timer:
  frame-rate independent, and it feels the same. The cool-down after surfacing (1.2 s) and A's menu (no cool-down)
  are unchanged.
- **Intents are read every step:** keys held as they are at that step; one-shots (the double-tap jump, a dive or
  surfacing asked for) wait for the next step, never longer than one step. The double-tap is still read from the
  key events' real timestamps (it's input, not simulation).
- **Only the camera is interpolated**, between the last two steps (a jump of more than 5 m isn't smoothed). The state
  everything else reads (P, U, yaw, pitch) is always the last step's.
- **The adapter** (src/player/move.ts, dive.ts) turns events into effects: splashes, ripples, the fade card, sounds,
  building the reef.
- **Movement golden:** identical up to the dive. The script now runs the 39 frames of the fade instead of waiting a
  real second, so those frames appear in the trace and later frame numbers move by 39; underwater values are the
  same. A new e2e runs the same script at 30 fps and ends within 4 cm of the 60 fps recording.

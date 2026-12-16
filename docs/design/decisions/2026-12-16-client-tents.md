---
date: 2026-12-16
session: client
topic: Pitching your tent, camps in the world, and sleeping to log off
files: [src/ui/pitch.ts, src/player/camps.ts, src/ui/actions.ts, src/player/input.ts]
---
- **A → "Pitch your tent here"** (connected, carrying a tent kit): visuals' claim preview stands 2.8 m ahead of you and
  follows as you walk. It's warm where the spot will do and dim violet where it won't, with the reason at the top
  of the screen.
  - Enter or A pitches it (a claim now; the tent goes up at dawn); Esc puts the kit away.
  - The spot is judged by backend1's own `pitchProblem` (other camps, named places), plus water, the clearings and
    colliders from src/core. The server decides.
  - The tent's shape and colour come from settler creation, until accounts keep them.
- **Camps** from the server's `camps` are drawn with visuals' kit: standing tents with their doors toward the river,
  and the claim marker on fresh claims. Plants step aside inside standing camps.
- **A → "Sleep in your tent"** (inside your standing tent's circle): the server saves you. The screen says
  "Goodnight. You sleep in your tent; reload the page to wake." and the connection closes; nothing moves after.

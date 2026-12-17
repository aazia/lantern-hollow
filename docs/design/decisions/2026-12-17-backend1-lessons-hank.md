---
date: 2026-12-17
session: backend1
topic: First-session lessons, Hank's part (first-session brief)
files: [src/sim/first-session.ts, server/core/town-core.ts]
---
- Hank notices a lesson settler within 10 m, walks over, gives the knife within 3 m, and stays near until the meal.
  The welcome walk and timed knife visit don't happen for someone in the lessons. All distances [DEFAULT].
- Steps end on the server's own results. Tracking ends within 8 m of something huntable. There is no pickup: the hunt
  puts the meat in the bag. Raw meat is refused during the cooking step. Skipping still gives the knife.
- Not built yet: a creature kept for each learner (the lesson uses whatever is out), tracks to follow, pausing hunger.

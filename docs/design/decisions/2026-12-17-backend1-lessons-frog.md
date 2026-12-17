---
date: 2026-12-17
session: backend1
topic: First-session lessons on the server, the frog's part (first-session brief)
files: [src/sim/first-session.ts, shared/lessons.ts, server/core/lessons.ts, server/migrations/0038_lessons.ts]
---
- With `NEW_ARRIVAL` on, a first settler starts the lessons; a new life after final death doesn't.
- Walking and turning are read from the moves the server accepts; V, inspecting the tent and the map are reported by the
  client, and count only on their own step.
- The map step ends when the map is closed again. One metre forward and 0.6 rad each way tick the move lesson [DEFAULT].

---
date: 2026-12-17
session: backend1
topic: One tent spot each (survival.md §16.2)
files: [server/core/town-core.ts, content/cast/frog/help.json]
---
The server refuses a second pitch once a settler has a claim or a standing tent: "you already have a tent spot". Moving
camp isn't in v1. A resend of the same pitch is still answered as done. Final death removes the camp, so a new life can
pitch.

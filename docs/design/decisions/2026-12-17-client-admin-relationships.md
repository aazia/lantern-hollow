---
date: 2026-12-17
session: client
topic: Azia's relationship panel in the game
files: [src/ui/admin-relationships.ts, src/player/online.ts]
---
- A "Relationships" button appears only after the server's `adminWelcome` (the server decides who is Azia;
  `GET /admin/relationships` answers 403 to anyone else). Players never get the button or the request.
- **Always closed on load,** opened only by a click, never remembered open across reloads (PM: it must never show in
  screenshots or recordings shown to players).
- **Fetched only when opened** (and by Refresh), never stored or logged.
- **What it shows:** per NPC, each player's value, highest, band and cooled state; each row expands to the recent
  changes (time, delta → value, kind, scores, flags, capped, reason). Text only (§15).
- Closes with the button, Esc or a click outside.

---
date: 2026-12-17
session: client
topic: Reading the Forum at its board
files: [src/ui/forum.ts, src/ui/actions.ts, src/player/online.ts]
---
- The Forum is read **at its board** (content/world/places.json `forum-board`): within 3 m, A → "Read the Forum"
  opens Bernardo's paper. It closes with A's menu, Esc, a click outside, or walking more than 5 m away.
- Items newer than your last visit come first under "Since you were last here", older ones under "Earlier" (7 days,
  as the server sends them). A first visit shows them all without headings. An empty edition says "Nothing pinned up
  yet."
- Text only (§15): headlines, bodies and P.S. lines are set as text, never HTML.
- **Not yet:** a board model in the world (visuals), and a sign on the map that there's something new.

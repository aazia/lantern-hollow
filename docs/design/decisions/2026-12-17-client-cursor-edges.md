---
date: 2026-12-17
session: client
topic: The painted cursor never turns into the system one
files: [CLAUDE.md]
---
Azia's playtest (17 Dec): "sometimes the custom mouse, sometimes a regular one". The cause is Chromium's rule for big
cursors. An image over 32 px is shown only while it fits wholly inside the page; otherwise the browser uses the next
cursor in the list, the system arrow (blink EventHandler::SelectCursor). Ours are 64, 96 or 128 px, so near the right
and bottom edges, where the ⚙, fullscreen and bag buttons and the keybar sit, the painted cursor dropped to the plain
one. Near an edge the set now switches to its painted 32 px images (already in the set). Back inside, it returns to
the chosen size. The few things the browser styles itself (links, summaries, labels, pickers, checkboxes) now use the
painted hover cursor too; text fields keep the text cursor. A new e2e sweeps every point of the page for a non-painted
cursor in the world, map, bag, settings, privacy, fullscreen and creation, and checks the edge switch at each size.

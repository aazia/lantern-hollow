---
date: 2026-12-16
session: client
topic: The tent frog's help is in the game - Space by your frog, or ⚙ → Help anywhere
files: [docs/design/npcs.md]
---
PM-approved plan, with Azia's yes to the ⚙ entry:
- When your tent stands, props' frog sits on its lily pad by the door (src/world/tentFrog.ts, found with
  `tentFrogOf`); it croaks when you open its help. Not solid. Only your own frog answers for now.
- Space in front of it opens its help card: characters' help.json by topic (npcs.md §5.9 order), each question with its
  answer, and a box to ask in your own words, matched on words and keywords (no AI). Nothing found: "Ribbit. Don't
  know that one. Ask {a townsperson}." The first time it introduces itself; after that, a welcome-home or idle line.
- ⚙ → "Help (the frog's notes)" opens the same card anywhere (the first night there's no frog yet).
- Walking away from the frog, Esc, or a click outside closes it. Text only.
Later: context hints, naming your frog, and the awakening lines.

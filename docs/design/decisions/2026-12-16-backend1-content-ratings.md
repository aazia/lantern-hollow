---
date: 2026-12-16
session: backend1
topic: Content levels PR 2: everything stored is rated, and young players only ever get 'all'
files: [src/sim/rating.ts, content/rules/young-lexicon.json, server/core/ratings.ts, server/migrations/0027_ratings.ts, server/core/dialogue.ts, server/core/npc-talk.ts, server/core/forum.ts]
---
- **Every stored text a young player could meet is rated 'all' or 'adult'** when it's written: episodes, NPC
  memories, notes and facts about players, gossip, Forum items, NPC–NPC talks, conversation lines, goals and plans.
  Migration 27 adds the columns; rows from before are rated when the server starts. **A missing rating is adult.**
- **The rating is code** (the PM: no AI change in this PR): characters' lexicon (docs/design/drafts/young-players.md
  §3) as data, content/rules/young-lexicon.json, matched as whole words and phrases, with allowed phrases ("high
  stones", "garden bed", Bagel's Spirit) and context words that only count near a trigger ("trip" near a mushroom,
  "date" near asking out). It fails safe: a hit rates the text adult. The summariser's own label joins in the v5
  batch; code keeps the last word.
- **A young player's turn (talk, opener, farewell)** carries nothing that rates adult: memories, notes, news, plans,
  goals, quotes, what's on the NPC's mind and earlier lines are each checked at the turn, whatever was stored.
  Players with no stated age are young.
- **The Forum:** a young reader gets only the items rated 'all'. **Overheard NPC talk:** a young listener gets
  "(they lower their voices)" for an adult-rated line, so they know something was said, never what.
- Adults are unchanged. The prompts aren't (that's PR 3, with characters' gentle voice rules and the backstop).

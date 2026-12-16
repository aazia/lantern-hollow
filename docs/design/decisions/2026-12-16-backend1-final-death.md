---
date: 2026-12-16
session: backend1
topic: Final death on the server (survival.md §16.6), PR C of near death, with Azia's answers
files: [src/sim/ghost.ts, src/sim/memorial.ts, server/core/ghosts.ts, server/core/town-core.ts, server/migrations/0024_final_death.ts, shared/messages.ts]
---
- **When:** a ghost not back in their body within 5 days (the clock runs while they're away; Azia), or a settler who
  dies again **within 7 days of coming back** (Azia). The town's tick sweeps expired ghosts whether or not they're
  online, so the tree grows for someone who never returns.
- **What goes:** the tent (camp removed), the bag, pantry and skills (survival state removed), open and late
  promises (they lapse, with no trust penalty and nothing for gossip). Broken ones already stand.
- **The town remembers (Azia):** the settler's row stays, with `died_at`, so every bond, episode, note and memory about
  them stays theirs. Each NPC who knew them (a bond or a talk together) gets a lasting memory, "{name} died near
  {place}. A tree is growing where they fell.", about nobody in particular so it can come up anywhere (grief, stories,
  NPC–NPC talk). A name is player text: unless it's plainly a name, the memory is an untrusted record (§15). How each
  NPC grieves, and meets the new stranger, is characters' to write.
- **Between lives and the new person:** the final card is `ghost {state:'final', name, diedAt, at}` (characters'
  words, "everyone here will remember you"), sent again on every reconnect until a new life is made; `welcome` carries
  `between: true`. Nobody sees them and they can do nothing. "Begin again" opens settler creation, which sends
  `rebirth {settler}` (shared/settler.ts SettlerDraft). The server checks it, refuses a name a living settler has or
  the old life's name (`error rebirth_refused`: not_between, bad_settler, name_taken), moves the account to a **new
  row with a new id** (`archived_email` on the old one, `settler` on the new), answers `reborn {playerId}` and closes
  the socket with 4004 so the client reconnects as the new person: a stranger to everyone, with a tent kit.
  A created settler keeps their own name on later connects. No wait before beginning again. [DEFAULT]
- **The memorial tree:** where they fell, from a sapling to full size over 28 days, never cleared
  (`memorials` message on arrival and to everyone when one appears; client and visuals draw it).
- **Not yet:** a respectful Forum item about the death waits for the town-news PR (a code-made `death` item, never
  the cause). Journals aren't on the server yet; when they are, they archive with the row.
- Migration 24 (23 is backend2's deals-gossip, #273).

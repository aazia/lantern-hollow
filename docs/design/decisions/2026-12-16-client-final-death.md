---
date: 2026-12-16
session: client
topic: Final death on screen, beginning again, memorial trees on the map
files: [src/ui/final.ts, src/player/memorials.ts, src/ui/map.ts, src/ui/creation/flow.ts, src/net/client.ts, src/player/online.ts]
---
- **The last card** (survival.md §16.6; backend1's PR C, `ghost {state:'final'}`): characters' words
  (content/cast/near-death/words.json `final`: "This life is over." …, "Begin again"). The ghost look and the
  days line go. The card stays until the button is pressed; clicks and keys don't dismiss it. While it's up, nothing
  else works (no walking, no A, no map), and whatever was open closes. The server sends it again on every arrival
  until a new life is made, so a reload lands back on it.
- **Begin again** opens settler creation, all ten steps, for a new person. "Enter the hollow" sends
  `rebirth {settler}`, and the card comes back with its button off while the server answers. A refusal reopens
  creation on its last step with the reason: a name someone living has, with "Choose a name", or a settler that
  didn't come through. `not_between` (an old tab) just closes the card.
- **The new person:** the server answers `reborn` and closes the socket with **4004**. The client reconnects at
  once, with no backoff. It starts the new life's message stream from the beginning and resends nothing of the old
  life's. The fresh `welcome` puts you at the arrival bank. The bag, camps and Promises come from the server as for
  any newcomer.
- **Memorial trees** (`memorials`, on arrival and when one appears) are on the map (M): a small drawn tree with the
  name of the life that ended, as text only, and "<name>'s tree" on hover. The painted icon and the tree in the world are
  visuals'. Growth is the server's (`growth`), and the map doesn't use it.
- Wordings not from words.json (the refusal reasons, "Not connected right now…") are plain placeholders
  [DEFAULT, Azia to confirm]; characters may replace them.

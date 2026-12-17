---
date: 2026-12-17
session: backend1
topic: Settler looks on the wire
files: [shared/settler.ts, shared/messages.ts, server/core/town-core.ts]
---
- **Gap (found by visuals):** settler creation stored each life's look, but the server never sent it, so every player
  was drawn as the default settler.
- **Decision (plan approved by the PM, shape agreed with client):** one zod schema, `SettlerLook`, for creation,
  storage and the wire. It is sent once per arrival, never in the every-tick `snap`:
  - your own in `welcome.look` and `settled.look`;
  - everyone's on their entry in `welcome.players` and `joined`.
  - A first settler or a rebirth re-sends `joined`, and the client rebuilds that model in place. Embodiment changes no
    look, so nothing is re-sent then.
- **Safety:** the look holds enums, colours, numbers and catalogue ids only. A stored look is re-checked before it's
  sent; if it fails, none is sent and the client draws the drifter. A deleted account's look is never sent again.
- **No migration:** the look already lives in each life's `players.settler`.

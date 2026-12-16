---
date: 2026-12-16
session: backend1
topic: Chess is switched off on staging and production until Astra's boards are placed
files: [wrangler.toml, server/env.ts, server/core/town-core.ts]
---
- Azia wants chess hidden in the world until Astra's boards are placed. The client shows it only with `?chess`
  (dev and e2e); the server closes it too, so a hand-made client can't sit at a placeholder board and call an NPC
  over.
- **`CHESS = "on"`** in wrangler.toml's dev `[vars]` only (local dev and every test). Staging and production have
  no CHESS var, so it's off there: every chess action is answered `chess_refused` 'busy', and nothing about chess is
  sent on join. To open it, add `CHESS = "on"` to that environment's vars when the boards are placed.
- TownCore's `chess` option defaults to on, so headless tests and tools need nothing.

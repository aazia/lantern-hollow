---
date: 2026-12-17
session: backend1
topic: Memorial trees shaped like the life that died; tents leave them room
files: [shared/settler.ts, shared/messages.ts, server/core/town-core.ts, src/sim/tents.ts]
---
- **Shape (agreed with props, PM approved):** each tree in `memorials` carries `shape`: that life's `kin`, `size`,
  `morphs`, `hair`, `parts` and `palette.glow`. Pattern, expression and keepsakes are left out for now.
- **No migration:** final death keeps the life's players row, and its settler record is never written after death (a
  new life is a new row). So the shape is read by joining the tree to its life: always the shape at death, never a
  later life's.
- **Fallback:** a missing or unreadable record gives the plain drifter's shape (`defaultLook('drifter')`).
  - **Deleted accounts:** this is also what a deleted account's tree shows. The life's row goes with the account and
    the tree stays, unnamed, as a plain drifter (PM approved: a shape is a personal detail).
  - **Export:** gets the shape for free with the dead life's settler record.
- **Keep-out:** a tent's edge must stay `TENTS.memorialClear` (1.5 m) from any memorial tree (Azia). Otherwise it's
  refused with characters' line: "too close to a memorial tree; leave it some room".
  - **Client preview:** `memorials` is optional in `pitchProblem`, so the client's preview keeps working until it
    passes the trees.
- **Frog:** the tent-pitch answer names the new reason, with "memorial" as a keyword.

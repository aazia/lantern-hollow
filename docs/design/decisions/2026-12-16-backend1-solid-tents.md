---
date: 2026-12-16
session: backend1
topic: Solid tents on the server (the movement check, waking at the door, NPC routes)
files: [server/core/town-core.ts, server/core/conversation.ts, src/sim/tents.ts]
---
- **The server's movement check includes every standing tent's box** (src/core/tents.ts, shared with the game),
  for everyone, the owner included; a ghost gets no colliders at all (Azia). Claims waiting for dawn aren't solid.
  The boxes are rebuilt when tents change: at dawn, and when a final death takes a tent down.
- **Waking at the door (Azia, the PM):** coming back after sleeping in your tent puts you just outside its doorway,
  facing out, so the walls don't hold you in. Sleeping still puts you on the bedroll inside, now turned with the tent
  (`bedPose`; before, the sleep spot wasn't turned to the tent's facing). Feet are set on the ground, inside the
  box's height band.
- **NPC routes go round tents:** when the boxes change, each resident's route is replanned with them (same timing,
  new paths), and clients get the new routes in the next snapshot.
- `content/rules/tents.json`'s `collide.half` is now read and validated by the rules schema (src/sim/tents.ts).

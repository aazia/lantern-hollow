---
date: 2026-12-17
session: visuals
topic: The goblin caves - three mouths on rock, no houses, no tunnels
---
- **Decision:** the six goblin houses are gone. Astra's three cave mouths (batch 3) stand on rock at the foot of the right bank's hill, facing the village. Each sits in front of a black dead end. Players can climb to its sill and look in but not go further. Goblins go inside and come back out.
- **Who:** Azia ("openings to caves ... just put them on rocks near a cliff face and one day we will build their tunnels"); PM approved the plan, then the plinths and steps.
- **Why:** CLAUDE.md §9 and survival.md §16.11 (goblins live in caves). No terrain cut, so the hill would come up through a passage floor. Each mouth stands on a rock plinth just high enough to stop that, with stone steps down.
- **What changed:**
  - content/world/caves.json: three mouths (id, model, x, z, yaw).
  - Core src/sim/caves.ts: plinth height and steps from the terrain; walkable sill and steps (caveDeckAt, used by core deckAt, so players and goblins climb them); colliders; doors. Unit tests: the ground never comes into a passage; steps one rise at a time; the threshold stops a body; doors clear; no trail on the stone.
  - src/world/caves.ts draws them:
    - her models with their levels of detail, in the hollow's painted look;
    - faceted, moss-topped rocks, with boulders along a raised plinth's front;
    - black veils deepening to a black end at her join;
    - one lamp at her `lamp` marker, plus embers.
  - Sites were picked where the opening can actually be seen from its door: a ray test in the game, past giant caps and tree limbs.
  - The 18 glow points and 9 seeded draws of the houses are kept, so nothing else in the world moves.
  - Goblins (src/npc/goblins.ts, goblinUpdate.ts): the two sack carriers walk the three doors and two plaza points. At a door they climb in, vanish 6-14 s, then come back out. With reduced motion they simply go and come back. Name tags hide while they're inside. Lantern carriers are unchanged.
  - The caves trail ends at the Lamp Keeper's door; the goblin-caves place moves there. The map marks each mouth (client's setMapCaves).
  - Frog help: a new "goblin-caves" entry.
  - e2e tests/e2e/caves.spec.mjs: carriers go home and come out; you reach each sill and stop at the threshold.
- **Rollback:** revert this change; the houses come back with it.

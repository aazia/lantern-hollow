# Visuals status (2026-12-17)

**Merged:** #401 camera C, #377 camera A, #349, #320, #301, #289.

**Waiting for CI (Actions down) for the Linux riverbank image:** #422 board clearing (ready) → #326 giant heights → #327 fairy lights (Azia approved both) → #451 caves (client-approved; backend1 reviews colliders) → #353 trail fix (main merged locally, re-check, then push).
- #416 camera eye clearance: pushed for CI (client's #420 follows).
- #456 wings: ready (Lune's dusky moth wings; Augie's smoked glass, folded).

**Next, in order:** third-person camera (V and ⚙ with client) → chess (Bone Garden clearing at (22, −72), rotated 90°; Heartwood spot under a lavender riverbank giant) → Moss (moss.md §3a; style check with the PM) → pond dish + swim-bend beach (add `swim-bend` place) → trail fix (b): giant stems off trails, spur to Augie's door → batch 2b → painted map shows B2.
**Notes:** looks leftovers: Hank's green, Bagel's label. A narrow dragonfly wing for the kit is a later job.

**CI:** full local checks first. Riverbank or server-shared data changes go through CI with all three baselines; otherwise `[skip ci]`, then "ready: #N @sha" to the PM.

**For visuals:**
- Moved or added anything solid: `node tools/world/colliders.mjs`, `npx tsx tools/world/arrival-paths.ts` (#455), then the layout golden.
- Edited paths.json, terrain.json or places.json (places flatten the ground): `paths.mjs` / `terrain.mjs`, then map, colliders, goldens.
- Frame ms: 6-frame blocks. Camera cover: the camera-clear e2e.

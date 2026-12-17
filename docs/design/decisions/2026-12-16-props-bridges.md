# Astra's bridges in the game

Astra's Batch 3c game-size bridges replace the placeholder decks (PM approved; visuals OK'd the change to their
src/world/bridges.ts, mesh only).

- **What shows:** B1 the fallen stem, B2 the goblin plank bridge and B3 the root arch, each with three levels of
  detail (lighter from 30 m, lightest from 70 m).
  - Built into assets/models/bridges/ by tools/assets/bridges.mjs: her checksums are checked, the 384 px atlas she
    embedded in all 12 files is shared, and the models are compressed. 0.62 MB in all, from her 2.8 MB.
  - Her sources stay in Drive, like the memorial trees'.
- **Placement:** each stands at its bank A at the deck's height there, with no turn, as she baked it.
- **Walking does not change:** her decks meet deckHeight at both ends of every bridge (B1 −0.345/−0.295, B2
  −0.428/−0.500, B3 −0.500/−0.186). Rail colliders, routes, terrain and the trails are untouched.
- **B2 has two states**, broken and mended, under one parent:
  - v1 shows it broken;
  - `setBridgeState('b2-planks', 'mended')` swaps it, ready for Hank's repair when that exists.
  - The goblins' two lantern glows moved to her two lamp markers. It's the same number of glow points, so no
    random draws change.
  - Her six fungus slots stay on the models, unused (she says they create no spawns).
- **Loaded before the world is built**, like the giant mushrooms (main.ts waits for both), so every frame, and
  the riverbank shot, shows the same bridges. If loading fails, or under `?props=old`, the placeholder decks
  show.
- **Goldens:** the riverbank images change (B1 is in view), and so does the layout's mesh count (+17: the
  merged placeholder out, her 18 level meshes in).

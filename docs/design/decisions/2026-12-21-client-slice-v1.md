---
date: 2026-12-21
session: client
topic: The Hank slice follows the v1 first session
files: [tests/game-e2e/hank-slice.spec.ts, playwright.game.config.mjs]
---
- The live game test (tests/game-e2e/hank-slice.spec.ts) now runs the v1 flow against a v1 server: the game e2e config sets `NEW_ARRIVAL:on` and no longer sets `DEFERRED_SYSTEMS:on`, so hunting, cooking, hunger and deals are off as they are for players.
- Steps: arrive, settle, the tent that already stands, the frog (move, view, map), Simone (pick, bag, the pair, one offer), the frog's farewell, then the deep talk with Hank. The knife, hunt, cook and eat steps are gone; their code and unit tests stay.
- The first session found a real bug: the speech panel covered the actions menu, so Pick could not be clicked. Menus and the bag now sit above it (tests/e2e/lesson-layers.spec.mjs).

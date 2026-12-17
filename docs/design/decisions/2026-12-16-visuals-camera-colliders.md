# Camera part C: giants are solid at eye height (visuals, 2026-12-16)

- **Why:** your eye can come within 0.3 m of a collider. A survey cast rays inward at 0.4, 0.9 and 1.4 m above the ground at every solid. It found Moonbell side caps and low giant caps up to 1.2 m outside their colliders, so walking up to one filled the screen with cap (the Hank playthrough).
- **What:** each giant with its own model (batch 1 and the Moonbell) measures itself where it's placed (src/world/mushrooms.ts `eyeBand`):
  - it takes its vertices 0.4–1.4 m above its base that lie outside its stem circle;
  - it groups them into 0.4 m cells and joins touching cells into clumps;
  - each clump becomes one more collider (centre, furthest point + 0.05 m).
  These colliders go through `fit` like the feet, so no trail gets blocked. Trail points blocked: 160 before and 160 after. It draws nothing from the seeded stream.
- **Result:** 103 more colliders. Meshes sticking out more than 0.3 m past any collider at eye height went from 14 to 6. The six left are:
  - three giants that `fit` shrank because their stems stand on trails, which trail fix part (b) moves;
  - three goblin houses, which become cave mouths in the looks pass.
- **Proof:** tests/e2e/camera-clear.spec.mjs "a giant at eye height is inside its colliders". Rays from 8 sides at 3 heights; every hit must be within 0.2 m of a collider. Giants shrunk off a trail are left out. It fails without the new colliders (a Moonbell's cap is 0.93 m out at 1.4 m).
- **Shared:** content/world/colliders.json, so the server walks round the same caps.

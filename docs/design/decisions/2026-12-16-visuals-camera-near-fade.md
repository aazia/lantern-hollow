# Camera near-fade: plants dissolve at your eye (visuals, 2026-12-16)

- **Why:** the camera is your eye, 0.92 m up, among plants as tall as you. In the Hank playthrough, blades you walked through filled the screen (shots 15 and 27). This is part A of the camera fix. Part C is solids matching their colliders, and part B is eye clearance on slopes (client wires it into move.ts).
- **What:** every walk-through plant drawn by `inst()` dissolves close to the eye with a screen-door dither (src/render/nearFade.ts):
  - fully gone nearer than 0.25 m, whole from 0.8 m;
  - no blending and no sorting;
  - distance is from the eye, so the ground cover at your feet is never touched.
  Solid plants (with colliders) are left alone. It is static, so reduced motion changes nothing.
- **Proof:** tests/e2e/camera-clear.spec.mjs uses 30 seeded spots 0.35 m from a plant. It renders each with the near plane at 0.05 m and at 0.3 m, then counts the pixels drawn by something nearer than 0.3 m. At most 2 frames may be over 20% filled. It fails with the fade off.
  Locally, over 200+ spots:
  - in the plants: frames over 20% filled went from 10 of 89 to 3, and mean cover from 10.7% to 7.4%;
  - random spots: from 8 of 132 to 5.
  The rest are solids (part C) and terrain (part B).
- **Cost:** no new draws. High-quality frame time is within noise at 3 cameras (riverbank median +1.6 ms, dance and market equal, over 3 rounds). The riverbank picture is unchanged.
- **Rollback:** `?nearfade=off`.

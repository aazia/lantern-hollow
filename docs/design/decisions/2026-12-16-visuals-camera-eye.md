# Camera part B: the ground is kept out of your eye (visuals, 2026-12-16)

- **Why:** against a steep bank or hillside the ground can come within a hand of the eye, and the view is all dirt (the Hank playthrough). This is part B of the camera plan (A: near-fade, C: solids match their colliders).
- **What:** a pure core function, src/core/eyeClearance.ts `eyeClearance(x, z, eyeY, yaw, height, clear?) → { lift, tilt }`.
  - It looks at the ground 8 ways round the eye, 0.35 m out.
  - Where the ground comes within `clear` of the eye (0.3 m standing; 0.12 m crouched, so crouching still brings you low), it lifts the eye just enough, at most 0.4 m.
  - When the rise is ahead of you (within 45°), it tips the view up, at most 0.3 rad.
  On open ground both are exactly 0.
- **How often:** over 17,000 random dry spots, it lifts a standing eye at 0.2% of them (at most 0.06 m) and a crouched one at 6.4% (at most 0.32 m). So it acts only at banks and steep hills.
- **Wiring:** client owns src/player/move.ts. Its `eyeOf` adds the lift to the eye and the tilt to the pitch, eased with `camera.eyeEase`; reduced motion is instant. The core stays pure, with unit tests in tests/unit/eyeClearance.test.ts.
- **Next:** the third-person boom (approved) reuses this for its terrain clearance.

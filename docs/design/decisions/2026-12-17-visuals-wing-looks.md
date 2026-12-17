---
date: 2026-12-17
session: visuals
topic: Wing parts with their own look - Lune's dusky moth wings, Augie's smoked glass, folded
---
- **Decision:** a wing part (`wings.*`) can carry its own look. Its `colour` (root), `edge`, `ring` (eyespots) and `lead` (leading edge) win over the palette's. `opacity` < 1 makes it glassy. `fold` 0..1 lays it down the back. `spots: false` drops its glowing eyespots.
- **Who:** PM after client's #429 (Lune's wings came out white: the wing shader read only the palette). Augie follows his sheet (2026-12-16: no longer a bat), so he gets no bat wings. PM confirmed.
- **Presets:**
  - Lune (lune.md): dusty grey-gold #b8a888, pale crescent edge #efe0c0, dusky eyespots #6a5a7a, folded like a cape to about the knee.
  - Augie (augie.md): smoked glass #6a5a70 at 45%, an amber leading edge #e0a060, folded tight down his back, no glowing spots.
- **How:**
  - src/creatures/schema.js keeps these fields, clamped, on wing parts only.
  - src/creatures/assemble.js passes them to src/assembly/materials.js wingMaterial. Glass blends without depth writes and cuts its painted shape itself (alpha test would lose it). It has its own program key.
  - src/assembly/sockets.js turns a folded wing about its own y, mirrored on the left.
- **Not yet:** the kit's fae wing is the round moth wing, so Augie's are moth-shaped smoked glass rather than Simone's long dragonfly blades (the sheet's `wings.dragonfly` isn't in the kit). A narrow wing shape is a kit job for later.
- **Tests:** tests/unit/creatures-wings.test.ts covers sanitising, own colours over the palette, glass vs solid, and both presets.
- **Rim (PM, after #456):** a wing with its own colours takes its rim light 75% from its edge colour (the night's teal keeps the rest) at 0.3 instead of 0.5. Edge-on, a thin wing is almost all rim, and Lune's read pale blue-white. Wings without their own colours are unchanged.
- **Rollback:** revert this change. Presets without the new fields look exactly as before.

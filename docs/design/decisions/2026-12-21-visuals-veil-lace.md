# The veil lace: the `reveal` effect's look (visuals, 2026-12-21)

The veil (content/rules/effects.json, `reveal`, tint #e8d9ff, 180 s) is drawn here; the effect state comes from the client (#539).
- **Lace on the edges of the view:** a scalloped doily of fine perforations, in the final composite (src/render/post.ts, `laceU`),
  made in code, no art asset. It eases in and out (src/world/veil.ts, about a second); the effect's own end ends it.
- **Reduced motion:** the lace stays off (its edge breathes); the hidden things still show, without their shimmer.
- **Things you hadn't noticed:** 28 static things (content/world/veil.json, from tools/world/veil-spots.ts, kinds lacecap,
  veilbloom, whisper-ring) drawn as pale outlines with a slow shimmer, seen through leaves, fading with distance. They are
  always there but only drawn under the veil. Never solid, never on the map (first-session §3), not in the seeded world
  (plain meshes on layer 1, so the river does not reflect them and the layout golden is untouched).
- **Tests:** tests/unit/veil.test.ts (spots on open ground, off trails and places), tests/e2e/veil.spec.mjs (shows, eases away,
  reduced motion). Regenerate the spots after any world change: `npx tsx tools/world/veil-spots.ts`.
- **For characters:** the frog's help may want a line about the veil's lace (they write the words).

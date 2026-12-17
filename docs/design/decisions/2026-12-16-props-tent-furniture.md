# Furniture inside the tents (tent insides PR T1)

Azia approved the tent-insides plan, which comes in three PRs: furniture, then the claim stake, then the frog. This is
the first.

- **What:** Astra's stool, pantry box, food bowl and mat (made by Azia with Astra) stand inside every standing tent.
- **Where:** at her per-shape layout in content/rules/tent-layouts.json, scaled with the tent.
- **Not solid:** they're decorative and never block anything. A claim that has no tent yet has no furniture.
- **Cost:** they switch to a lighter level past 15 m and aren't drawn past 35 m. All camps together cost at most
  8 draw calls.
- **Frog spot:** `frogSpot(shape, tent)` (src/world/tent-layouts.ts) gives where each tent's frog sits: on its lily
  pad just outside the door, beside it. Client's frog card and the frog model (PR T3) both use it, and it stays
  client-side.
- **Comparing:** `?props=old` loads the pre-repaint tents, without furniture.

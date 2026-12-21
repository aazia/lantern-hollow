Giant mushrooms take their height from where they stand (Azia; the PM approved the plan). Their places, types and turns are unchanged, and the old random height is still drawn so nothing else in the seeded world moves. The numbers live in content/world/giants.json, so Azia can tune them without code; `?heights=old` shows the old heights.

- Zones, blended at their edges, each giant picking its height within its zone from a hash of its position:
  - River: within 8 m of the bank, tallest (28–41 m).
  - Dance ground: its ring's edge tall (28–38 m); beside the dance floor medium (16–22 m).
  - Meadow: 16–26 m.
  - Dark grove (south of z −4): shorter (10–18 m), leaning up to 6° so they read gnarled.
- **Near routes (changed from the plan, and why):** the bank trails run right beside most river giants, so "small near trails" would have shrunk the river's best-known giants to 7–12 m (the dance-ground spotted one from 18.6 m to 11.6 m).
  - Beside a trail or an NPC route: a medium cap of 12–18 m ("trailside"). Their caps clear the trail overhead.
  - By a named place or a bridge end: small (7–12 m).
- **Caps:** a cap must not hang lower than 6 m over a bridge deck or a place; the giant shrinks until it clears.
  - Two small giants already overhung before this change: one by the cooking fire, one by Palm Court. Even at 7 m they still do, so tests/e2e/giants.spec.mjs lists them as known until they are moved, which is Azia's call.
- **Solids:** taller giants have wider stems, kept off routes by the batch 1 guard.
- **Fungi spots:** four spots that the wider stems now cover were placed again (`tools/world/fungi-spots.ts --keep`, which keeps every spot that is still valid): hushcap-3, dusk-rockets-1, pockmark-2 and speckled-sweetcap-2. The other 56 did not move.
- **Cost:** frame time is unchanged within noise at High and Low.

**Azia's answers (2026-12-16, via the PM):**
- Giants beside a trail stay medium, as built.
- The two giants whose caps hung over the cooking fire and Palm Court move just far enough to clear: 0.5 m and 1.5 m. Any giant whose cap would still hang low at the 7 m minimum steps away a quarter metre at a time, and the seeded draws don't change. The overhang check now predicts the cap the way the world measures it: off the stem by the gill's offset, and counted from the landmark's own ground.
- A tall "cathedral" ring at the dance ground: later, maybe.
- **The green parasol stands at 0.7 of its zone's height** (Azia, `kindScale` in giants.json): 8.8–24.6 m across its 7 places, never under 7 m; same places.

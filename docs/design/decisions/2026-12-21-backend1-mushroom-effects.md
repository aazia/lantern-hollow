# Mushroom effects: Use on yourself (backend1, plan B1)

Azia approved plan B (mushroom expeditions) on 20 Dec; this is its first batch.

- `content/rules/effects.json`: effects are a few primitives from a closed set (scale, speed, jump, gravity, tint, glow, trail, mute, voice range, sway, dance, laugh, reveal), each at most 10 minutes; `uses` maps a mushroom item to the effects it can give (one is picked, seeded by the action message). The first set: pockmark giggles, veil lace shows hidden things (private), violet shelf stretches or shrinks, glowcap glows, beadtuft leaves beads, nettlecrown fizzes (faster, higher), jellylamp floats. Numbers are defaults for Azia to adjust.
- A new act, `use` (bag, Use): uses up one mushroom, on yourself only, one effect at a time. It is not eating: no hunger, no poison. Eating stays as it was (off in v1).
- Migration 39 `player_effects`: one row per player (effect, mushroom, started, ends, place). In the account export and removed with the account.
- The server sends `effect` to you (with the line) and, if the effect is visible, to everyone connected (without the line); a new arrival gets the ones in force. Clients end an effect themselves at `endsAt`. The server's speed cap moves with the effect's `speed`. Reach, talk and tent distances do not change with size; colliders stay on the client.
- The client draws the primitives later (visuals); this PR carries the data, the rules, the bag button and the frog's help answer.
- Held back until Azia answers: death by mushroom (B4); built so toxin conditions can plug in.

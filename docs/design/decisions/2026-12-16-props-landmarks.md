# Astra's Batch 3 landmarks placed in the world (placement PR 1)

Azia approved placing Astra's Batch 3 landmarks (made by Azia with Astra) as the first placement PR:

- **The wishing well** at the `wishing-well` place, facing the end of its trail up from the root arch. New solid circle, r 0.95.
- **Bernardo's market stall**, Astra's model in place of the glade's procedural stall 0. It keeps that stall's solid
  circle and its vendor and customer spots. Its lantern light moves to her lamp.
  - Azia also chose (H3 option A) to move it 1 m toward the river: `bernardo-stand` goes from (−9.9, 99.5) to (−8.9, 99.3).
    This makes room for the bringer's bottle home at (−14.5, 102), which a later PR places.
  - The stall still stands on the market–dance trail, as the old one did (0.25 m from its middle, was 0.58 m).
    Bending that trail is for visuals if Azia wants it.
- **The dance-ground hearth**: her bonfire under the game's own dance fire. It replaces the ring of logs and stones;
  the flames, light and solid circle are the game's.
- **The communing orb's stand** under the game's orb, at its spot. New solid circle, r 0.8; the fae commune 1.25 m out.
  Its glass holds a light in the orb's changing colour.
- **The town cooking fire** at `cooking-fire`: her bonfire, the spit and the pot on the spit's socket. It has the
  game's fire motes (lower and warmer) and its own light. New solid circle, r 0.8.

Left out on purpose:
- the Forum board swap, until Astra's fixed board (lamp on the reader's left) arrives;
- stall 2, which keeps the procedural look;
- the Braid, which is not in v1.

`?props=old` keeps the procedural glade for comparing, with the same solids.

Details: docs/design/assets.md (Landmarks). The world's layout fingerprint changes only by:
- the new solids;
- the places' moved stand;
- stall 0 and its vendor moving 1 m;
- the new models.

Nothing seeded moves.

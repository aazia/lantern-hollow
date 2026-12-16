Where the 60 fungi spots grow (content/rules/fungi.json `at`; Azia approved the overhead and in-game sheet). The positions come from the world as the game builds it, by tools/world/fungi-spots.ts (npx tsx; run it again after anything in the world moves), not by hand.

Each spot sits in its place and on its species' ground or wood:
- giants: round the foot of a giant mushroom; shelf kinds on the stem, under 2.5 m.
- cap litter: in the shade under a giant's cap.
- logs and stumps: on the giant trees' big surface roots, which stand in for logs until Astra's logs and stumps arrive (the PM's call). The generator re-places them then, and the spots keep their ids.
- meadow: open valley floor away from giants, some on the new hills.
- riverbank: right at the water, with gentle ground to stand on close by.
- dark grove: south of the wishing well (z < −4), on trunks, roots and the ground between.
- the plank bridge, the market and the pond: on the deck's edges, by Bernardo's stand, round the planned pond rim.
- reef: on the reef floor, `world: 'reef'`; it switches on when the server knows who is underwater.

Trunk spots are placed by a ray from outside onto the real bark (trunks bulge and lean, so a radius alone buried some). Every spot is off the trails by at least 1 m (the plank bridge is its own place), out of the river and of solids, a settler can stand within 3 m, and spots keep 3 m apart (8 m within a species, 3 m in the small places): tests/unit/fungi-spots.test.ts checks each one.

Until the species' meshes exist, each spot shows a small glowing placeholder cluster in one colour per species (src/world/fungi.ts), placed by its own hash so the seeded world doesn't move. Picked or regrowing spots still show; hiding them follows when the client draws spots from the server's `fungi` message.

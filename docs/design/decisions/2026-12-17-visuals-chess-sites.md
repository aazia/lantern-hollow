The two chess boards have their own cleared sites, kept as data in content/world/clearings.json (src/core/clearings.ts). Each site is a rectangle or a ring with an edge, a keep-out for giant stems and a height limit for caps reaching over it. Inside a site the ground is level, easing back into the hills over the edge; the levelling fades out near the water so the river shallows keep their shape. Nothing grows there: plants, flowers, their glows and fungi spots are all kept out, and nobody can pitch a tent.

- **The Bone Garden** is at (26, −72): 23 × 28 m, board turned π/2. It sits 4 m east of the first plan (x 22), because nearer the water the river's shallows would override the levelling. It is flat to 0.000 m.
- **The Heartwood** is at (14.7, 131.9): a 3 m ring facing the water, with the giant's stem as its back wall. The giant does not move. The backup spot (z 145.9) lay outside the world (|z| ≤ 140). Flat to 0.12 m.

Giants, trees and boulders in a site's way move to the nearest good spot (src/world/sites.ts): dry, 2 m off the trails and arrival paths, clear of places, and clear of every big solid, including things already moved. The search has no randomness. Three giants, five trees and four boulders moved, and no moved trunks overlap. Tree roots stop short of a site. Two fungi spots inside the sites were placed again with `fungi-spots.ts --keep`.

The world's seeded stream must not shift, so everything after a move draws as if nothing had moved:
- tree pairs and their bridging branches use where the tree was drawn;
- vine counts use the drawn branch length;
- the small mushrooms under a moved cap scatter around where it was drawn;
- the levelling fades out before the water, where plants check the water line.

The seeds were compared at every init stage against #326, and they match. Colliders changed only near the two sites.

Azia approved, relayed by the PM ("doesn't need pictures first").

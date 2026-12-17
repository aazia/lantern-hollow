---
date: 2026-12-17
session: client
topic: The chess boards stand in their sites
files: [docs/design/chess.md]
---
The two boards leave their placeholder spots for the centres of visuals' cleared sites (content/world/clearings.json),
and a unit test holds each board's x, z equal to its site's, with every square, stand spot and solid inside it. The
Bone Garden is at (26, −72), turned π/2 across its 23 × 28 m court. The Heartwood is at (14.7, 131.9), turned π/2:
White sits with their back to the giant's stem and looks over the board to the river; Black sits with the water
behind. The numbers stay in content/world/chess-boards.json (one schema for game and server) rather than being read
from terrain data at load, so the server and tests keep one source and the test catches any drift.

# Chess boards stand in a clearing (visuals, 2026-12-16)

- **Why:**
  - Grass and flowers grew through the Heartwood table (client, chess D1: seen from White's seat).
  - A blade over the board can hide the squares, as chess3d's "a1 is the dark square" test showed once the giants' heights shifted the scatter.
- **What:** src/render/materials.ts drops any land plant within a board's clearing, after the seeded stream has drawn it, as it does on paths, so nothing else in the world moves. Flowers there aren't solid either (`clearOfPaths`).
  - The clearing reaches 1 m past a table's seats, or past a ground board's court corners and stands.
  - It reads content/world/chess-boards.json, so it moves with a board when the placement PR moves Heartwood off the pond and the Bone Garden south.
- **Effect:** 5 small flower colliders go (colliders.json). The riverbank picture loses one thin far stalk (178 px at 480×270).

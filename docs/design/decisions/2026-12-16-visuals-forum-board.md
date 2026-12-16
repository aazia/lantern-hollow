---
date: 2026-12-16
session: visuals
topic: The Forum board model
files: [tools/blender/board.py, src/world/board.ts, assets/models/board.glb, content/world/colliders.json]
---
- The Forum is read at a noticeboard at content/world/places.json `forum-board`, beside Bernardo's stand. Model:
  tools/blender/board.py: two posts, planks, a small mushroom-cap roof, The Forum's sheet and notes pinned on, and a
  caged lamp so it reads at night. It faces the riverside path.
- Two draw calls, about 5,000 triangles close up and 1,500 beyond 22 m, 39 KB. It loads with the other models
  (src/world/models.ts) and is built in the world build, so the layout golden stays deterministic.
- Collider: a 0.55 m circle at the place, small enough to stand and read within the menu's 3 m. The collider and
  lamp light are there even when the model can't load.
- Contact sheet docs/contact-sheets/forum-board/ with three questions for Azia (roof, lamp, papers that change).

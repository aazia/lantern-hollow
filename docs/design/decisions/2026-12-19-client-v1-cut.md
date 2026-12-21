---
date: 2026-12-19
session: client
topic: The client hides what v1 leaves out
files: [src/ui/features.ts]
---
- Actions and HUD for hunting, cooking and eating, hunger, spoilage and deals are hidden when `welcome.off` names them.
- Underwater has no server switch: the client doesn't dive unless the page has `?underwater` (the reef's tests use it).
  The code and the reef stay.
- Mushroom picking stays. The cooking fire stays on the map and in the world (PM, 2026-12-19).

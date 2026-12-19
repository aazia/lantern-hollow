---
date: 2026-12-19
session: backend1
topic: v1 cut - hunting, cooking and eating, hunger, spoilage, deals and intro visits are switched off (Azia)
files: [src/sim/features.ts, server/core/town-core.ts, server/core/survival-store.ts, content/cast/frog/help.json]
---
- Code, content and tests stay. `src/sim/features.ts` has one switch each; all are off in v1.
- The server refuses eat, cook, hunt and every deal action; hunger doesn't fall online or away and arrivals read full.
- No welcome or knife visit. Creatures still live and can be watched. Mushroom picking stays.
- Planting and the Dreamseed have no switch: neither can be done yet.
- `welcome.off` tells the client what to hide. Test servers set `DEFERRED_SYSTEMS = "on"`; production never does.

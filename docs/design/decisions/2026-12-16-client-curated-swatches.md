---
date: 2026-12-16
session: client
topic: Settler creation uses visuals' curated swatches
files: [src/ui/creation/swatches.ts, content/rules/swatches.json]
---
- Settler creation's colour swatches now come from visuals' content/rules/swatches.json (#140): skin 16, flush 8,
  eyes 14, hair 16, glow 10, cloth 18, all named. The client's stand-in list is gone.
- The client still passes each colour through `clampColour`, as a guard against a hand-edited file. A unit test
  checks that none of visuals' colours is actually changed by it.

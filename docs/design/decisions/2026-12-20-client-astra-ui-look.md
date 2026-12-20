---
date: 2026-12-20
session: client
topic: Astra's UI look, part 1
files: [src/ui/theme.css, src/ui/art]
---
- Astra's approved art (panel, wildthings, wordmark; webp) and her three OFL fonts live in `src/ui/art/`, licences beside them.
- `src/ui/theme.css` loads after `style.css` and only paints: nine-sliced leaf panels, amber Fraunces headings, ivory Lora text. Layout stays in `style.css`.
- Title: lantern, wordmark, "Come in" (the existing entry), a privacy link. The controls line stays until the shortcut bar (part 2) replaces it.
- Daytime (Azia, 2026-12-20): the dark panels stay as they are over a day world.
- The lantern walk and the glade vendors are skipped when `welcome.off` names `lanternWalk` / `gladeVendors` (backend1's #525).

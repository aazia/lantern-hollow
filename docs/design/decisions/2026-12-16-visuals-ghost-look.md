---
date: 2026-12-16
session: visuals
topic: How being a ghost looks (moonlit, breath on glass, shimmer at the edges)
files: [src/render/ghost-post.ts, src/render/ghost-frame.ts, src/render/post.ts, src/ui/ghost-look.ts, src/ui/ghost.ts, src/ui/style.css, tools/paint/fx_tex.py, content/cast/frog/help.json]
---
- Being a ghost (survival.md §16.6) keeps the hollow's saturation and contrast; nothing is greyed out or washed out
  (CLAUDE.md §4). Client's placeholder veil (tint + desaturate) is replaced. Sheet:
  docs/contact-sheets/ghost-look/. Azia chose all three effects:
  - **Moonlit:** hues turn cooler with saturation kept; warm lamp light drains to a pale moon colour and dims.
  - **Breath on glass:** a painted frost mask in saturated cool colours (teal, lavender, moon blue, dark detail, not
    milky white) creeps in from the frame; it never lifts the black levels.
  - **Shimmer at the edges:** a slow heat-haze waver and colour split, none in the middle of the view.
- Finding your way back shows without a number: the frost draws back toward the frame, the lamps warm again, and a
  cool edge glow brightens (Azia: both the frost retreating and the glow brightening).
- Other ghosts keep client's faint pulsing fade (Azia), not rim-lit glass.
- Strength: one `strength` value; soft 0.6 / middle 1.0 / strong 1.4. **Azia chose strong (1.4).**
- It is drawn inside the existing final composite (no extra pass); when alive it is off and the picture is
  pixel-identical (the riverbank golden checks it). Cost while a ghost, measured in paired 6-frame blocks at
  1280×720, device pixel ratio 2: about 0.3 ms at High, 0.15 ms at Low. Reduced motion stills the waver and the creeping frost. Every value is in src/ui/ghost-look.ts.

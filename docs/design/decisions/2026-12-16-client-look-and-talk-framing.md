---
date: 2026-12-16
session: client
topic: Drag to look, talk framing, grass flattening
files: [src/player/look.ts, src/render/materials.ts, src/player/input.ts, src/ui/talk.ts, src/npc/tag.ts]
---
Azia's answers (via the PM):
- **Drag to look:**
  - hold the right button anywhere on the world, or the left on the bare world (never from UI), and drag;
  - the view follows the mouse: left looks left, down looks down. Pitch is clamped at ±1.3 rad, so you see the sky
    and your feet without flipping.
  - Letting go eases the view back. ←/→ still turn you, and walking always follows where you face, never the drag.
  - The cursor stays visible, in its grab state; no pointer lock. The browser menu is suppressed only on the game
    canvas.
- **A click-outside is now a plain click** (press and release within 6 px). A drag never closes a talk, chat or
  panel.
- **Talking frames the NPC:** the view eases to their face and zooms in a little (FOV ×0.85), then eases back when
  the talk ends. The look-at card hides during a talk.
- **Grass and flowers flatten** within 1.5 m of you and the NPC while you talk, and spring back after. The settler-sized
  cast are never hidden. This is `setFlatten` in `sway()` (visuals' shader, a one-off OK from the PM; visuals to
  review): uniforms for two points, with only two strengths eased on the CPU each frame. Hanging plants don't
  flatten.
- **Reduced motion:** framing and flattening snap with no easing, and there's no zoom.

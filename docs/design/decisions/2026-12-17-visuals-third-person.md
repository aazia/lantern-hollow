---
date: 2026-12-17
session: visuals
topic: Third-person camera - V switches first person (default) and over the shoulder; the boom stops short of solid things
---
- **Decision:** V, or ⚙ › View, switches between first person and "over the shoulder". The choice is remembered on this device (`lh_view`).
  - **First person stays the default** (Azia, via the PM).
  - **Over the shoulder:** the camera sits up to 2.2 m behind you, from a pivot 0.5 m above your eye, along your view.
  - Talking, chess, sleep, the final card, the ghost and underwater are always first person, because they have their own cameras.
- **Who:** the PM approved the plan as written; client reviews the adapter files (move.ts, input.ts, settings.ts, main.ts).
- **How:**
  - **Core:** `src/core/boom.ts` is pure. Along the boom it stops 0.25 m short of colliders (circles, boxes, banded bridge rails), giant caps (`shroomTops`, solid to 0.45 r above the underside), and the ground and decks (0.2 m above).
  - With under 0.9 m of room, it's first person.
  - **Adapter:** `src/player/view.ts` places the camera. Pulling in is instant, so the camera never passes through something; letting out eases over about 0.15 s, and reduced motion is instant.
  - It draws your body with `buildPerson` (the default settler), turned to face your view. The body shows whenever the boom is out.
- **Your own look:** the client isn't sent its own settler preset yet, so you see the default settler, as others see you today. `setSelfLook(look)` switches it when backend1 and client send each settler's look (the PM has asked them).
- **Not yet:** dragging the mouse turns the view about the camera, not around you; an orbiting drag can come later. Bridge rails above your head block the boom (it's first person under them).
- **Tests:**
  - tests/unit/boom.test.ts: open ground, yaw and pitch, a stem, too close, a rail's band, a cap, a slope, a box.
  - tests/e2e/view.spec.mjs: V and the default; a walk round a giant stem keeps the camera out of it; ⚙ and V agree.
- **Frog help:** `third-person`, and the settings answer names the view.
- **Rollback:** revert this change. Nothing else reads `lh_view`.

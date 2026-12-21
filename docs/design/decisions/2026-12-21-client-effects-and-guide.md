---
date: 2026-12-21
session: client
topic: Effects drawn on bodies, and the field guide as a book of cards
files: [src/player/effectLook.ts, src/ui/effectMods.ts, src/ui/guide.ts]
---
- Effect primitives are drawn client-side on everyone's bodies (and yours over the shoulder): size, tint and glow (on copies of the body's materials, the originals put back), sway and dance, a trail of beads, sparks or lace, and a laugh bubble now and then.
- On you: `speed`, `jump` and `gravity` change how you move (the server's cap already moves with `speed`); `mute` quietens the world's sound; a private tint washes your view faintly.
- `reveal` (hidden things showing through) is not drawn: it needs art from visuals. `voiceRange` is reserved. Laughing has no sound yet, only a bubble.
- The field guide (J) is a card per mushroom: its name only when the server sends one (an empty outline until then), what it looks like, and three slots, what it does, where and when. Each shows what you found out and how you know it, or an empty outline with no words in it. Tell stays on facts you found out yourself.
- The weather message needs no client view for now: the rain is visuals' to draw.

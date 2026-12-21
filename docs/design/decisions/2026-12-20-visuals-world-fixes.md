# Azia's world fixes (visuals, 2026-12-20)

Playtest fixes, one change. Everything is moved or dropped after the world's random draws, so the seeded stream and
everything else placed stays as it was.
- **Removed:** the little code-made fairies, goblin wanderers and village workers, moths, puffballs, dandelions, orb pods
  and little mushrooms taller than 1.2 m (orbs on sticks). Kept: the lantern walk, the Upper Years. Lantern flowers
  became low amber glow mushrooms.
- **Paths:** 2.4 m wide and cobbled (in the ground shader); nothing stands on them: giants, trunks and rocks step
  aside (`besidePath`), two goblin houses are not built, the walk goes round Bernardo's stall. Tests: paths-clear.
- **Rocks:** 1.2 m and bigger stand only at the world's edge (38.5 m from the river's middle, plus their radius).
- **Grass:** half as much, 60% as tall (foliage.json). Small mushrooms keep 1.2 m from a giant's stem.
- **Camera (P8):** the default is high behind: 6 m back, 4.5 m up, 35° down (src/core/boom.ts HIGH). V cycles high,
  shoulder, first person. Under ?shot the default stays first person (the tests' fixed eye). Tags, labels, sound and
  lights measure from you, not the camera (`eyePos`).

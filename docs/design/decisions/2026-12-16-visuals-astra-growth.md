# Astra's small growth (batch 2 v2) in the world (visuals, 2026-12-16)

- **What:** every small plant the world scatters (grass, ferns, lavender spikes, coral blooms, puffballs, lantern flowers, dandelions and orb pods, bell flowers, hanging vines, canopy leaves, lily pads, lotus, reeds, path glow, and the small mushrooms as embercaps) is drawn as one of Astra's batch 2 models. Each is placed at the old plant's foot, tilt and height. The seeded draws are unchanged, so nothing moves and the colliders are identical.
- **Small mushrooms (Azia):** the dance ring stays red. The scattered ones are tinted lilac, peach, teal or bone by position, so the red pickable "lantern-giant" stays unique. The ring has 26 places, of which 21 are on land (5 sit below the water line and were never drawn).
- **Drawing:** one InstancedMesh per plant set per level of detail (src/world/growth.ts). Levels switch per plant by distance and are re-sorted when the camera moves 2 m. Low quality keeps half of the grass, ferns and river plants. Ids whose manifest has no third level keep two.
- **Cost:** about a third of the triangles (High riverbank 11.9 M → 4.2 M), 20–30% less frame time at 3 cameras, High and Low, +25–46 draw calls, about +4 MB GPU memory.
- **Rollback:** `?growth=old` draws the old kit.

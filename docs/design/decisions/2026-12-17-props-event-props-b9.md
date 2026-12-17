# Astra's Batch 9 replaces the event stand-ins; three palms frame the reading circle (props)

Step (c) of the approved event set-dressing plan. The palms are Azia's yes (2026-12-17, via the PM).

- **Her models:** the 30 files at three levels, built into assets/models/event-props/ with one shared atlas.webp
  (0.73 MB in all).
  - The tool checks every file against her checksums first and reads them only as data. Her sources stay in Drive,
    as for the bridges.
  - Levels switch at her distances: 20 m and 50 m for the small props, and as her manifest gives for the rest.
  - Her `_glow` meshes (the lanterns' paper, the stone's candle, the palms' seeds) are unlit.
  - Her lanterns get only a faint near-white tint each, because her paper is painted warm already. The floated ones
    use her level 1, instanced.
  - Her pole's hook is on its +X side, so the game turns the model a quarter turn to keep the hook facing the fire,
    as the stand-in's did. Strings tie at her `string` socket, lanterns hang from her `hang` socket, and the pages
    lie at the stone's `page` socket.
  - The stand-ins stay only as the fallback if her models can't load.
- **Palms:** Mooncup (A) south of the reading circle at (−22, 108), Spires (C) north-west at (−22.5, 116.05),
  and Riverfall (B), the widest, on Palm Court's open corner at (−24.29, 109.35). The east side stays open toward
  visuals' pond.
  - Mooncup was first east, at (−16.9, 112.4), until the pond was planned: an ellipse at (−13.5, 112.5),
    semi-axes 3.57 × 2.51 m, with a rim of 1.54 m or more. It now stands 9.6 m from the pond's centre, clear of its
    rim + 1 m + its own trunk whichever way the long axis runs (6.53 m needed).
  - Each is 4.1–4.3 m from the stone, outside the seats and stands (at least 0.73 m clear) and off the trails.
  - Spires and Riverfall are at least 1 m from every solid, the Braid's posts and the orb-keeper's bottle
    included; Mooncup is 1.5 m.
- **The trunk rule:** each palm is solid round its trunk up to a settler's height (1 m), root flare and lean
  included, as tools/assets/event-props.mjs measures from her mesh (trunks.json): A r 0.42, B r 0.51 (its centre
  0.1 m off the model's origin, kept as `solidAt`), C r 0.42.
  - This is the giants' "stem or body" idea measured directly. Their 1.8× stem rule, applied to her slender
    0.2 m trunks, would miss the 0.42 m root flare and B's 0.43 m lean.
  - The fronds above are passable.
- **Colliders:** colliders.json 1065 → 1068 (the three trunks). arrival-paths.json was re-run; only its hash
  changed.
- **`?props=old`:** draws none of it; the stone and the palms stay solid.
- **Not placed yet:** the sitting rock and the towels, for the swim, wait for visuals' swim-bend beach.

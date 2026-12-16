// How being a ghost looks (survival.md §16.6; decisions/2026-12-16-visuals-ghost-look.md): every knob in one place, so
// tuning changes values, not code. The hollow keeps its colour (never greyed out): hues turn cooler and warm lamps go
// pale (moonlit), frost creeps in from the edges of the view (breath on glass), and the edges waver (shimmer). As you
// find your way back the frost draws back and the edge glow brightens. Drawn by src/render/ghost-post.ts; other
// ghosts' faint pulsing fade is drawn by src/player/others.ts.
export const GHOST_LOOK = {
  /** How strong the whole look is: soft 0.6, middle 1, strong 1.4. [DEFAULT soft, Azia to confirm] */
  strength: 0.6,
  /** Moonlit: how far hues turn cooler (degrees, at strength 1), how much warm lamp light drains, and to what. */
  coolShift: 22,
  warmDrain: 0.9,
  moon: '#c8d6ff',
  /** Breath on glass: how far the frost reaches in (share of the view from the edge) just after dying and when nearly
   * back, how opaque it is, and its two colours: saturated cool colours, never milky white. */
  frostNew: 0.25,
  frostBack: 0.04,
  frostOpacity: 0.8,
  frostTint: '#2fb0b8',
  frostTint2: '#9a7ee6',
  /** Shimmer at the edges: the heat-haze waver (pixels of a 720-pixel-tall view) and the colour split there. */
  waverPx: 6,
  split: 0.006,
  /** The glow at the screen's edges: dim at first, brighter as embodiment comes back (never a number on screen). */
  glow: '#dcecff',
  glowMin: 0.08,
  glowMax: 0.55,
  /** Seconds to fade in on dying and out on returning. */
  fadeSeconds: 2.5,
  /** Other ghosts: how see-through, and how their shimmer pulses. */
  settlerOpacity: 0.32,
  shimmerHz: 0.45,
  shimmerAmount: 0.14,
} as const;

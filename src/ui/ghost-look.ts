// How being a ghost looks (survival.md §16.6): every knob in one place, so visuals' real look (they own it) swaps
// values, not code. A PLACEHOLDER from the client session: a pale, cool veil over the world, a soft glow at the edges
// that brightens as you find your way back, and other ghosts as a faint, slowly pulsing shimmer.
export const GHOST_LOOK = {
  /** The veil over the world: a cool pale colour, how strongly it covers, and how much colour drains out. */
  tint: '#a9bfdc',
  tintStrength: 0.28,
  desaturate: 0.55,
  /** The glow at the screen's edges: dim at first, brighter as embodiment comes back (never a number on screen). */
  glow: '#dcecff',
  glowMin: 0.08,
  glowMax: 0.55,
  /** Other ghosts: how see-through, and how their shimmer pulses. */
  settlerOpacity: 0.32,
  shimmerHz: 0.45,
  shimmerAmount: 0.14,
} as const;

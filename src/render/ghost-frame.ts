// The ghost look's numbers for one frame (survival.md §16.6; decisions/2026-12-16-visuals-ghost-look.md). Pure: no
// three.js, no DOM, so it's tested on its own. ghost-post.ts turns the result into shader uniforms.

/** The values in src/ui/ghost-look.ts that the shader reads. */
export interface GhostLookValues {
  /** Soft 0.6, middle 1, strong 1.4. */
  readonly strength: number;
  /** How far hues turn cooler, in degrees, at full strength. */
  readonly coolShift: number;
  /** How much of a warm lamp's glow drains to the moon colour (0–1). */
  readonly warmDrain: number;
  /** How far the frost reaches in, as a share of the view, just after dying and when nearly back. */
  readonly frostNew: number;
  readonly frostBack: number;
  /** How opaque the frost is where it covers (0–1). */
  readonly frostOpacity: number;
  /** The heat-haze waver at the edges, in pixels of a 720-pixel-tall view, and the colour split there. */
  readonly waverPx: number;
  readonly split: number;
  /** The edge glow: dim at first, brighter as you come back. */
  readonly glowMin: number;
  readonly glowMax: number;
  /** How long the look takes to fade in on dying and out on returning. */
  readonly fadeSeconds: number;
}

/** What the shader gets this frame. Everything is 0 when alive (the alive picture is untouched). */
export interface GhostFrame {
  /** Overall amount: fade × strength. The shader skips all ghost work when this is 0. */
  amount: number;
  /** Hue turn as a share of the colour wheel (negative for reds and oranges, in the shader). */
  cool: number;
  /** Warm-lamp drain, 0–1. */
  drain: number;
  /** Frost front, as a share of the half-view from the frame (0 = none). */
  reach: number;
  frostOpacity: number;
  /** Waver in uv units, and colour split. */
  waver: number;
  split: number;
  /** Edge glow strength. */
  glow: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The fade toward on (1) or off (0), over `seconds`; instant when seconds is 0. */
export function stepFade(fade: number, on: boolean, dt: number, seconds: number): number {
  const target = on ? 1 : 0;
  if (seconds <= 0) return target;
  const step = dt / seconds;
  return on ? Math.min(target, fade + step) : Math.max(target, fade - step);
}

/**
 * The frame's numbers from the look, the fade (0–1), how far back you are (0–1), and whether motion is reduced (the
 * frost then stands at its place instead of creeping in with the fade).
 */
export function ghostFrame(
  look: GhostLookValues,
  s: { fade: number; progress: number; still: boolean },
): GhostFrame {
  const fade = clamp01(s.fade);
  const p = clamp01(s.progress);
  const k = Math.max(0, look.strength);
  const amount = fade * k;
  if (amount <= 0)
    return { amount: 0, cool: 0, drain: 0, reach: 0, frostOpacity: 0, waver: 0, split: 0, glow: 0 };
  // ease out, so the frost creeps in quickly then slows, like breath spreading on glass
  const creep = s.still ? 1 : 1 - (1 - fade) * (1 - fade);
  return {
    amount,
    // warmth comes back as you do: half the cool and most of the drain are gone by the time you're back
    cool: (look.coolShift / 360) * amount * (1 - 0.5 * p),
    drain: clamp01(look.warmDrain * Math.min(1, amount / 0.6) * (1 - 0.6 * p)),
    reach: lerp(look.frostNew, look.frostBack, p) * (0.5 + 0.5 * k) * creep,
    frostOpacity: clamp01(look.frostOpacity * fade),
    waver: (look.waverPx / 720) * amount,
    split: look.split * amount,
    glow: lerp(look.glowMin, look.glowMax, p) * fade,
  };
}

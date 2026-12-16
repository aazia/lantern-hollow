// What a server creature plays (src/sim/creatures.ts sends each creature's `mode`) and how it leaves when the
// server says it is gone. Data: content/plans/<plan>.json modeClips and goneClip, content/plans/index.json modes and
// vanish. Pure: the adapter that draws server creatures calls these and plays the result.
import { PLANS } from './plans.gen.js';
import INDEX from '../../content/plans/index.json' with { type: 'json' };

/** The server's creature modes, in order. */
export const MODES = INDEX.modes;
/** How a creature leaves, by the server's `why`: hunted, left, died. */
export const VANISH = INDEX.vanish;

/** The clip for a mode; an unknown mode or plan falls back to the creature's own default clip, then the plan's first. */
export function clipForMode(plan, mode, genome) {
  const P = PLANS[plan];
  return P?.modeClips?.[mode] ?? genome?.anim?.default ?? P?.clips?.[0];
}

/**
 * How to play a creature leaving: the clip to play once and hold (null: keep the current one), how long the fade
 * takes, and how many spores puff out. Hunted creatures curl up as if at rest; nothing is ever shown dying.
 */
export function vanishFor(plan, why) {
  const v = VANISH[why] ?? VANISH.left;
  return { clip: v.clip ? (PLANS[plan]?.goneClip ?? null) : null, fadeMs: v.fadeMs, spores: v.spores };
}

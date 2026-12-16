// Feel and look values (tech.md §7). The game reads these every frame, so the tuning panel (backquote, src/ui/tuning.ts)
// changes them live; its "Copy values" button gives JSON to paste back here. Friendship, overhearing and other
// server-side values live with their systems (src/sim/config.ts).

export const CONFIG = {
  move: {
    /** Walking and running speed, metres per second. */
    walk: 2.6,
    run: 6,
    /** Speed multipliers in shallow water and while crouching. */
    wade: 0.55,
    crouch: 0.45,
    /** How quickly speed follows the keys (higher = snappier). */
    accel: 8,
    /** Turning per pixel of mouse or touch movement, radians. */
    mouseTurn: 0.0022,
    touchTurn: 0.005,
    /** Swimming in the reef world, metres per second (Shift = fast). */
    swim: 2.4,
    swimFast: 5.5,
  },
  jump: {
    /** Upward speed at take-off (m/s) and gravity (m/s²): together they set jump height and time. */
    speed: 3.6,
    gravity: 11,
  },
  camera: {
    /** Eye height standing and crouching, metres; how fast it moves between them. */
    eye: 0.92,
    crouchEye: 0.5,
    eyeEase: 10,
    /** Head bob while walking: steps per metre and height. */
    bobRate: 3.2,
    bobAmount: 0.025,
  },
  look: {
    /** Fog density over the land (the reef world has its own). */
    fog: 0.02,
    exposure: 0.95,
    /** Bloom strength and the brightness it starts from. */
    bloom: 0.7,
    bloomThreshold: 0.45,
    /** God-ray strength when the moon is in view (0 = off). */
    godRays: 1.6,
  },
};
export type Config = typeof CONFIG;

// Proximity voice, the client's pure rules (voice, plan A3): how loud and from which side someone sounds, and who to
// start and stop hearing. No DOM and no WebRTC: the controller (./controller.ts) and the tests use these as they are.
// The server decides who may be heard at all (src/sim/voice.ts: within 12 m, staying until 15 m, six at most); these
// only shape how it sounds.

/** Push to talk: hold this key (docs/design: V, T, Enter, A, I, J, M, N, F and Space already have jobs). */
export const PTT_KEY = 'KeyB';

/** Full volume this close, silent at `farM` (a little inside the server's 15 m, so a voice fades out before it is cut). */
export const VOICE_NEAR_M = 2.5;
export const VOICE_FAR_M = 14;
/** The most a voice leans to one ear, 0–1. */
export const VOICE_PAN_MAX = 0.8;

/** Volume 0–1 by distance: full inside the near circle, then a smooth fade to nothing at the far edge. */
export function gainAt(distM: number): number {
  if (!(distM > VOICE_NEAR_M)) return 1;
  if (distM >= VOICE_FAR_M) return 0;
  const t = (distM - VOICE_NEAR_M) / (VOICE_FAR_M - VOICE_NEAR_M);
  return (1 - t) ** 1.5;
}

/** Left (−1) to right (+1) for a voice at (dx, dz) from you, when you face `yaw` (forward is (−sin, −cos)). */
export function panOf(dx: number, dz: number, yaw: number): number {
  const d = Math.hypot(dx, dz);
  if (d < 0.5) return 0; // right on top of you: both ears
  const right = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d;
  return Math.max(-1, Math.min(1, right)) * VOICE_PAN_MAX;
}

/** Of the voices the server lets you hear, those to pull now and those to let go (blocked and your own never). */
export function planHearing(
  hear: readonly string[],
  pulled: ReadonlySet<string>,
  blocked: ReadonlySet<string>,
  me: string,
): { pull: string[]; drop: string[] } {
  const want = new Set(hear.filter((id) => id !== me && !blocked.has(id)));
  return { pull: [...want].filter((id) => !pulled.has(id)), drop: [...pulled].filter((id) => !want.has(id)) };
}

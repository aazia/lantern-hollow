// Eye clearance (camera part B, decisions/2026-12-16-visuals-camera-eye.md): on a steep slope or against a bank, the
// ground can come within a hand of your eye, and the camera shows only dirt. This looks round the eye (8 points at
// EYE_PROBE metres) and says how far to raise the eye and how far to tip the view up, so the ground is never nearer
// than EYE_CLEAR. Pure: the caller passes the ground; the adapter (src/player/move.ts eyeOf) eases what it returns.

/** How far round the eye the ground is looked at, metres. */
export const EYE_PROBE = 0.35;
/** The ground is kept at least this far below a standing eye, metres; crouched, CROUCH_CLEAR (crouching is meant to
 * bring you low, so only ground right at the eye counts). */
export const EYE_CLEAR = 0.3;
export const CROUCH_CLEAR = 0.12;
/** At most this much lift, metres (more would float you above your own body). */
export const MAX_LIFT = 0.4;
/** At most this much upward tilt, radians (about 17°). */
export const MAX_TILT = 0.3;

export interface Clearance {
  /** Metres to add to the eye's height, 0..MAX_LIFT. */
  lift: number;
  /** Radians to tip the view up, 0..MAX_TILT: only when the ground rises in front of you. */
  tilt: number;
}

/**
 * How to keep the ground out of the eye at (x, eyeY, z) looking along `yaw` (the game's yaw: forward is
 * (-sin yaw, -cos yaw)). Nothing changes on open ground: lift and tilt are 0 unless the ground comes within EYE_CLEAR.
 */
export function eyeClearance(
  x: number,
  z: number,
  eyeY: number,
  yaw: number,
  height: (x: number, z: number) => number,
  clear = EYE_CLEAR,
): Clearance {
  let lift = 0,
    front = 0;
  const fx = -Math.sin(yaw),
    fz = -Math.cos(yaw);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const need = height(x + dx * EYE_PROBE, z + dz * EYE_PROBE) + clear - eyeY;
    if (need <= 0) continue;
    lift = Math.max(lift, need);
    // the ground that rises ahead (within 45° of where you look) tips the view up
    if (dx * fx + dz * fz > 0.7) front = Math.max(front, need);
  }
  return {
    lift: Math.min(MAX_LIFT, lift),
    // a small nod that grows with the rise (no step at the first millimetre), plus whatever the lift can't clear
    tilt: Math.min(MAX_TILT, Math.max(0, front - MAX_LIFT) / EYE_PROBE + Math.min(0.08, front * 2)),
  };
}

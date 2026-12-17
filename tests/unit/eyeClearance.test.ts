import { describe, expect, it } from 'vitest';
import {
  CROUCH_CLEAR,
  EYE_CLEAR,
  EYE_PROBE,
  MAX_LIFT,
  MAX_TILT,
  eyeClearance,
} from '../../src/core/eyeClearance.ts';

const flat = () => 0;
// a bank rising to +x (yaw -π/2 looks along +x: forward is (-sin yaw, -cos yaw) = (1, 0))
const bank = (k: number) => (x: number) => Math.max(0, x) * k;
const EYE = 0.92;

describe('eyeClearance: the ground is kept out of the eye', () => {
  it('changes nothing on open ground or a gentle slope', () => {
    expect(eyeClearance(0, 0, EYE, 0, flat)).toEqual({ lift: 0, tilt: 0 });
    expect(eyeClearance(0, 0, EYE, 0, bank(0.5))).toEqual({ lift: 0, tilt: 0 });
  });
  it('lifts the eye when a bank comes within EYE_CLEAR, just enough', () => {
    const c = eyeClearance(0, 0, EYE, Math.PI, bank(2.2)); // looking away from the bank
    const need = 2.2 * EYE_PROBE + EYE_CLEAR - EYE;
    expect(c.lift).toBeCloseTo(need, 6);
    expect(c.tilt).toBe(0); // the bank is behind you: no tilt
  });
  it('tips the view up when the ground rises ahead, and never past MAX_TILT or MAX_LIFT', () => {
    const c = eyeClearance(0, 0, EYE, -Math.PI / 2, bank(2.2));
    expect(c.tilt).toBeGreaterThan(0);
    const wall = eyeClearance(0, 0, EYE, -Math.PI / 2, bank(50));
    expect(wall.lift).toBe(MAX_LIFT);
    expect(wall.tilt).toBe(MAX_TILT);
  });
  it('crouched, only ground right at the eye counts (crouching still brings you low)', () => {
    const h = bank(1); // 0.35 m up within the probe
    expect(eyeClearance(0, 0, 0.5, Math.PI, h).lift).toBeGreaterThan(0);
    expect(eyeClearance(0, 0, 0.5, Math.PI, h, CROUCH_CLEAR)).toEqual({ lift: 0, tilt: 0 });
  });
  it('tilts in smoothly: a millimetre of rise ahead gives next to no tilt', () => {
    // a ledge ahead (x > 0.1) standing 1 mm higher than the clearance allows
    const ledge = (x: number) => (x > 0.1 ? EYE - EYE_CLEAR + 0.001 : 0);
    const c = eyeClearance(0, 0, EYE, -Math.PI / 2, ledge);
    expect(c.tilt).toBeGreaterThan(0);
    expect(c.tilt).toBeLessThan(0.01);
  });
  it('is the same for the same place (no state, no randomness)', () => {
    const h = (x: number, z: number) => Math.sin(x * 3) + Math.cos(z * 2);
    expect(eyeClearance(1.3, -2.1, 0.5, 0.7, h)).toEqual(eyeClearance(1.3, -2.1, 0.5, 0.7, h));
  });
});

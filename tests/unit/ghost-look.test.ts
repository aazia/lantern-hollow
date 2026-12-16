import { describe, expect, it } from 'vitest';
import { ghostFrame, stepFade, type GhostLookValues } from '../../src/render/ghost-frame.ts';
import { GHOST_LOOK } from '../../src/ui/ghost-look.ts';

const L: GhostLookValues = GHOST_LOOK;
const at = (progress: number, fade = 1, still = false, look = L) =>
  ghostFrame(look, { fade, progress, still });

describe('ghost look (survival.md §16.6)', () => {
  it('is all zero when alive, so the alive picture is untouched', () => {
    const f = at(0.5, 0);
    expect(Object.values(f).every((v) => v === 0)).toBe(true);
    expect(Object.values(at(0, 1, false, { ...L, strength: 0 })).every((v) => v === 0)).toBe(true);
  });

  it('the frost draws back and the edge glow brightens as you come back', () => {
    const steps = [0, 0.25, 0.5, 0.75, 1].map((p) => at(p));
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.reach).toBeLessThan(steps[i - 1]!.reach);
      expect(steps[i]!.glow).toBeGreaterThan(steps[i - 1]!.glow);
      expect(steps[i]!.drain).toBeLessThan(steps[i - 1]!.drain); // warmth comes back to the lamps
    }
    expect(steps[4]!.reach).toBeGreaterThan(0); // a thin rim stays until you're alive again
  });

  it('starts at about a quarter of the view at middle strength, more at strong', () => {
    expect(at(0, 1, false, { ...L, strength: 1 }).reach).toBeCloseTo(L.frostNew, 5);
    expect(at(0).reach).toBeGreaterThan(L.frostNew);
  });

  it("strength scales every effect; strong is Azia's choice", () => {
    expect(L.strength).toBe(1.4);
    const soft = at(0, 1, false, { ...L, strength: 0.6 });
    const strong = at(0, 1, false, { ...L, strength: 1.4 });
    for (const k of ['amount', 'cool', 'reach', 'waver', 'split'] as const)
      expect(strong[k]).toBeGreaterThan(soft[k]);
  });

  it('never drains a lamp all the way, and never greys out', () => {
    for (const s of [0.6, 1, 1.4, 3])
      expect(at(0, 1, false, { ...L, strength: s }).drain).toBeLessThanOrEqual(1);
    // the look has no desaturate or veil knobs any more
    expect(Object.keys(GHOST_LOOK)).not.toContain('desaturate');
    expect(Object.keys(GHOST_LOOK)).not.toContain('tint');
  });

  it('fades in and out over fadeSeconds', () => {
    let f = 0;
    for (let i = 0; i < 10; i++) f = stepFade(f, true, 0.1, 2.5);
    expect(f).toBeCloseTo(0.4, 5);
    for (let i = 0; i < 40; i++) f = stepFade(f, true, 0.1, 2.5);
    expect(f).toBe(1);
    for (let i = 0; i < 40; i++) f = stepFade(f, false, 0.1, 2.5);
    expect(f).toBe(0);
    expect(stepFade(0, true, 0.016, 0)).toBe(1);
  });

  it('with reduced motion the frost stands in place instead of creeping in', () => {
    expect(at(0, 0.2, true).reach).toBeCloseTo(at(0, 1, true).reach, 5);
    expect(at(0, 0.2, false).reach).toBeLessThan(at(0, 1, false).reach);
  });
});

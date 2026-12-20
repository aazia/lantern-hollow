// The look by hour (src/sim/daylight.ts, content/world/look.json): night is the look before the day was added, noon is
// golden and bright, and the hours between blend smoothly.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import LOOK_JSON from '../../content/world/look.json' with { type: 'json' };
import { LOOKS, etHour, lookAt } from '../../src/sim/daylight.ts';

const vec3 = z.tuple([z.number(), z.number(), z.number()]);
const num = z.number().min(0);
const Look = z
  .object({
    skyHorizon: vec3,
    skyZenith: vec3,
    skyGlowWide: vec3,
    skyGlowTight: vec3,
    skyDisc: num,
    stars: num.max(1),
    aurora: num.max(1),
    sunColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    sunIntensity: num,
    sunElevation: num.max(1),
    sunGlow: vec3,
    hemiSky: z.string().regex(/^#[0-9a-f]{6}$/i),
    hemiGround: z.string().regex(/^#[0-9a-f]{6}$/i),
    hemiIntensity: num,
    fogColor: z.string().regex(/^#[0-9a-f]{6}$/i),
    fogDensity: num,
    fogHigh: vec3,
    waterDeep: vec3,
    waterMid: vec3,
    waterTint: vec3,
    exposure: num,
    bloom: num,
    bloomThreshold: num,
    godRays: num,
    lamps: num,
  })
  .strict();
const File = z.object({
  about: z.string(),
  keys: z.array(z.object({ hour: z.number().min(0).max(24), look: z.string() })).min(2),
  looks: z.record(z.string(), Look),
});

describe('look.json', () => {
  it('has the shape the render expects, every keyframe names a look, hours rise, and it wraps the day', () => {
    const f = File.parse(LOOK_JSON);
    for (const k of f.keys) expect(f.looks[k.look]).toBeDefined();
    f.keys.forEach((k, i) => i && expect(k.hour).toBeGreaterThan(f.keys[i - 1]?.hour ?? 99));
    expect(f.keys[0]?.hour).toBe(0);
    expect(f.keys[f.keys.length - 1]?.hour).toBe(24);
    expect(f.keys[0]?.look).toBe(f.keys[f.keys.length - 1]?.look);
  });
});

describe('the look by hour', () => {
  it('night at midnight and late evening is the night look; late morning is the day look', () => {
    expect(lookAt(0)).toEqual(LOOKS.looks.night);
    expect(lookAt(22)).toEqual(LOOKS.looks.night);
    expect(lookAt(11)).toEqual(LOOKS.looks.day);
    expect(lookAt(17)).toEqual(LOOKS.looks.day);
  });
  it('wraps round the clock and never jumps: a minute apart is nearly the same look', () => {
    expect(lookAt(24)).toEqual(lookAt(0));
    for (let h = 0; h < 24; h += 1 / 12) {
      const a = lookAt(h),
        b = lookAt(h + 1 / 60);
      expect(Math.abs(a.exposure - b.exposure)).toBeLessThan(0.02);
      expect(Math.abs(a.lamps - b.lamps)).toBeLessThan(0.05);
      expect(Math.abs(a.sunElevation - b.sunElevation)).toBeLessThan(0.02);
    }
  });
  it('is dim and lamplit in the evening, bright with lamps as accents by day', () => {
    expect(lookAt(23).lamps).toBe(1);
    expect(lookAt(12).lamps).toBeLessThan(0.2);
    expect(lookAt(12).stars).toBe(0);
    expect(lookAt(19).sunElevation).toBeLessThan(lookAt(12).sunElevation);
  });
  it('reads the hour in New York with minutes', () => {
    const h = etHour(new Date('2026-12-20T17:30:00Z')); // EST is UTC−5
    expect(h).toBeCloseTo(12.5, 5);
  });
});

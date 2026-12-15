import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { sanitizeGenome, LIMITS, PLANS } from '../../src/creatures/schema.js';
import { variant, randomGenome, spawnSpecies, WILD_PLANS } from '../../src/creatures/variant.js';

const preset = (id: string) => JSON.parse(fs.readFileSync(`content/creatures/${id}.json`, 'utf8'));
const presets = fs
  .readdirSync('content/creatures')
  .filter((f) => f.endsWith('.json'))
  .map((f) => preset(f.slice(0, -5)));

describe('creature genomes', () => {
  it('every preset is already valid (sanitizing changes nothing that matters)', () => {
    for (const p of presets) {
      const g = sanitizeGenome(p);
      expect(g.id).toBe(p.id);
      expect(g.parts.length).toBe(p.parts.length);
      for (const [k, v] of Object.entries(p.morphs)) expect(g.morphs[k]).toBeCloseTo(v as number);
    }
  });

  it('clamps hostile or broken input into safe limits', () => {
    const g = sanitizeGenome({
      plan: 'dragon',
      size: 1e9,
      morphs: { long: 99, girth: 'x' },
      palette: { back: 'red; drop' },
      parts: Array.from({ length: 50 }, () => ({ type: 'eye.glow', socket: 'eyeA', scale: 40 })).concat([
        { type: 'rocket', socket: 'back' },
      ] as unknown as { type: string; socket: string; scale: number }[]),
      pattern: { type: '<script>', scale: -5 },
      glow: { strength: 1e6 },
      anim: { speed: 0 },
    });
    expect(g.plan).toBe('hexapod');
    expect(g.size).toBe(LIMITS.size[1]);
    expect(g.morphs.long).toBe(LIMITS.morph[1]);
    expect(g.morphs.girth).toBe(0);
    expect(g.palette.back).toMatch(/^#[0-9a-f]{6}$/);
    expect(g.parts.length).toBe(LIMITS.maxParts);
    expect(g.parts.every((p) => p.scale <= LIMITS.partScale[1])).toBe(true);
    expect(g.pattern.type).toBe('none');
    expect(g.glow.strength).toBe(LIMITS.glowStrength[1]);
    expect(g.anim.speed).toBe(LIMITS.speed[0]);
  });

  it('variants are deterministic, small, and keep the parent', () => {
    const p = sanitizeGenome(preset('mossback'));
    const a = variant(p, 'w12'),
      b = variant(p, 'w12'),
      c = variant(p, 'w13');
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.parent).toBe('mossback');
    expect(Math.abs(a.size / p.size - 1)).toBeLessThanOrEqual(0.15 + 1e-9);
    for (const k of Object.keys(p.morphs))
      expect(Math.abs(a.morphs[k]! - p.morphs[k]!)).toBeLessThanOrEqual(0.2 + 1e-9);
    expect(a.parts.map((x) => x.type)).toEqual(p.parts.map((x) => x.type));
  });

  it('random new species are always valid, varied and deterministic', () => {
    const seen = new Set<string>(),
      plans = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const g = randomGenome(i);
      expect(sanitizeGenome(g)).toEqual(g);
      expect(PLANS[g.plan as keyof typeof PLANS]!.clips).toContain(g.anim.default);
      plans.add(g.plan);
      seen.add(g.palette.back);
    }
    expect(seen.size).toBeGreaterThan(150);
    expect(plans.size).toBe(WILD_PLANS.length); // every wild body plan gets new species
    expect(plans.has('biped')).toBe(false); // people are designed, never rolled
    expect(randomGenome(5)).toEqual(randomGenome(5));
  });

  it('spawnSpecies validates and never reuses an id', () => {
    const s = spawnSpecies({ id: 'mossback', size: 99 }, new Set(['mossback', 'mossback-2']));
    expect(s.id).toBe('mossback-3');
    expect(s.size).toBe(LIMITS.size[1]);
  });
});

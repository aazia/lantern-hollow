// Ecosystem variant rules as data (content/rules/ecosystem.json) and variant tiers that open with the
// town's awakening and age (survival.md §16.4, living-npcs.md §14.13).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
// @ts-expect-error plain ES module
import { ECOSYSTEM, TIERS, CEILINGS, checkEcosystem, townAwakening, tierFor, tier } from '../../src/creatures/ecosystem.js';
// @ts-expect-error plain ES module
import { variant } from '../../src/creatures/variant.js';
// @ts-expect-error plain ES module
import { LIMITS } from '../../src/creatures/schema.js';

const preset = (id: string) => JSON.parse(fs.readFileSync(`content/creatures/${id}.json`, 'utf8'));
const presets = fs.readdirSync('content/creatures').filter((f) => f.endsWith('.json')).map((f) => preset(f.slice(0, -5)));

describe('ecosystem rules', () => {
  it('the rules file is valid', () => {
    expect(checkEcosystem(ECOSYSTEM)).toEqual([]);
  });

  it('rejects tiers that break a ceiling, shrink, or open out of order', () => {
    const bad = structuredClone(ECOSYSTEM);
    bad.variantTiers.tiers[2].size = 5;
    bad.variantTiers.tiers[3].hue = 1;
    bad.variantTiers.tiers[4].minDays = 1;
    const errs = checkEcosystem(bad).join('\n');
    expect(errs).toMatch(/tier 2: size must be/);
    expect(errs).toMatch(/tier 3: hue is smaller/);
    expect(errs).toMatch(/tier 4: opens before/);
  });

  it('town awakening weights NPCs over players, and ignores a side with nobody', () => {
    expect(townAwakening([], [])).toBe(0);
    expect(townAwakening([40, 60], [])).toBe(50);
    expect(townAwakening([], [80])).toBe(80);
    const both = townAwakening([20], [100]);
    expect(both).toBeGreaterThan(20);
    expect(both).toBeLessThan(60);  // players count for less than the hollow's own people
    expect(townAwakening([500, -9], [])).toBe(50);  // clamped to 0..100
  });

  it('a tier opens only when awakening AND town age both reach it', () => {
    expect(tierFor(0, 0).tier).toBe(0);
    expect(tierFor(99, 0).tier).toBe(0);    // a young town stays gentle, however awake
    expect(tierFor(0, 999).tier).toBe(0);   // an old town that is still asleep too
    expect(tierFor(45, 30).tier).toBe(2);
    expect(tierFor(100, 365).tier).toBe(TIERS.length - 1);
    expect(tier(99).tier).toBe(TIERS.length - 1);
  });
});

describe('variants by tier', () => {
  it('tier 0 is the small change the hollow started with', () => {
    for (const p of presets) for (let s = 0; s < 20; s++) {
      const v = variant(p, s, 0);
      expect(v.tier).toBe(0);
      expect(v.parts.map((x: { type: string }) => x.type)).toEqual(p.parts.map((x: { type: string }) => x.type));
      expect(Math.abs(v.size / p.size - 1)).toBeLessThanOrEqual(TIERS[0].size + 1e-9);
    }
  });

  it('later tiers change more, and every tier stays inside the hard limits', () => {
    const spread = (t: number) => {
      let size = 0, partsChanged = 0;
      for (const p of presets) for (let s = 0; s < 30; s++) {
        const v = variant(p, s, t, { mate: presets[(s + 1) % presets.length] });
        size = Math.max(size, Math.abs(v.size / p.size - 1));
        if (v.parts.map((x: { type: string }) => x.type).join() !== p.parts.map((x: { type: string }) => x.type).join()) partsChanged++;
        expect(v.size).toBeGreaterThanOrEqual(LIMITS.size[0]);
        expect(v.size).toBeLessThanOrEqual(LIMITS.size[1]);
        expect(v.parts.length).toBeLessThanOrEqual(LIMITS.maxParts);
        expect(v.parts.some((x: { type: string }) => x.type.startsWith('eye.')) || !p.parts.some((x: { type: string }) => x.type.startsWith('eye.'))).toBe(true);
      }
      return { size, partsChanged };
    };
    const t0 = spread(0), t3 = spread(3), t5 = spread(5);
    expect(t0.partsChanged).toBe(0);
    expect(t3.size).toBeGreaterThan(t0.size);
    expect(t3.partsChanged).toBeGreaterThan(0);
    expect(t5.partsChanged).toBeGreaterThanOrEqual(t3.partsChanged * 0.5);
    for (const k of Object.keys(CEILINGS)) for (const t of TIERS) expect(t[k]).toBeLessThanOrEqual(CEILINGS[k]);
  });

  it('hybrids only blend within one body plan', () => {
    const moss = preset('mossback'), finch = preset('gillfinch'), thistle = preset('thistlehound');
    for (let s = 0; s < 40; s++) expect(variant(moss, s, 5, { mate: finch }).mate).toBeUndefined();
    expect(Array.from({ length: 40 }, (_, s) => variant(moss, s, 5, { mate: thistle }).mate).filter(Boolean).length).toBeGreaterThan(0);
  });
});

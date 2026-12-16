import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  sanitizeGenome,
  expressGenes,
  geneValues,
  shiftColour,
  GENES,
  LIMITS,
  PLANS,
} from '../../src/creatures/schema.js';
import { parseGeneRules, checkGeneRules } from '../../src/sim/dna.ts';

const preset = (id: string) => JSON.parse(fs.readFileSync(`content/creatures/${id}.json`, 'utf8'));
const ids = fs
  .readdirSync('content/creatures')
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -5));
const N = GENES.genes.length;
const all = (x: number) => Array.from({ length: N }, () => x);
const idx = (id: string) => GENES.genes.findIndex((g) => g.id === id);
const only = (id: string, x: number) => all(0).map((v, i) => (i === idx(id) ? x : v));

const range = (id: string) => GENES.genes.find((g: { id: string }) => g.id === id)!.range as number;

describe('content/rules/genes.json (the single source for schema.js and the sim)', () => {
  it('parses with the sim’s schema and has every gene the sim selects on', () => {
    const rules = parseGeneRules(GENES);
    expect(checkGeneRules(rules)).toEqual([]);
    expect(GENES.genes.map((g) => g.id)).toEqual([
      'hue',
      'light',
      'contrast',
      'size',
      'build',
      'patternScale',
      'partScale',
    ]);
  });

  it('keeps every individual range inside awakening tier 0 (hue 25°, size 15%)', () => {
    const r = Object.fromEntries(GENES.genes.map((g) => [g.id, g.range]));
    expect(r.hue).toBeLessThanOrEqual(25);
    expect(r.size).toBeLessThanOrEqual(0.15);
  });

  it('names a build morph the kit has for every plan', () => {
    for (const [name, p] of Object.entries(PLANS)) expect(p.morphs, name).toContain(p.buildMorph);
  });
});

describe('expressGenes: how an individual looks', () => {
  it('genes of 0 and no quirks give the species exactly', () => {
    for (const id of ids) {
      // mid-November: no season change (the puffhopper's Dec–Feb winter coat, the luna moth's Apr–Sep broods) applies
      const { genome, instance } = expressGenes(
        preset(id),
        { g: all(0), seed: 7 },
        { now: Date.UTC(2026, 10, 15) },
      );
      expect(genome, id).toEqual(sanitizeGenome(preset(id)));
      expect(instance.missing).toBeNull();
      expect(instance.damaged).toBeNull();
      expect(instance.oddEye).toBeNull();
    }
  });

  it('is deterministic', () => {
    const dna = { g: [40, -70, 10, 90, -30, 55, -100], q: { missing: 2, oddEye: 80 }, seed: 12345 };
    expect(expressGenes(preset('lunamoth'), dna)).toEqual(expressGenes(preset('lunamoth'), dna));
  });

  it('applies each gene at its range, and stays inside LIMITS at the extremes', () => {
    const base = sanitizeGenome(preset('gillfinch'));
    const big = expressGenes(base, { g: only('size', 100) }).genome;
    expect(big.size).toBeCloseTo(base.size * (1 + range('size')), 6);
    const parts = expressGenes(base, { g: only('partScale', -100) }).genome;
    parts.parts.forEach((p, i) =>
      expect(p.scale).toBeCloseTo(
        Math.max(LIMITS.partScale[0], (base.parts[i]?.scale ?? 1) * (1 - range('partScale'))),
        6,
      ),
    );
    const bm = PLANS[base.plan]?.buildMorph ?? '';
    expect(expressGenes(base, { g: only('build', 100) }).genome.morphs[bm]).toBeCloseTo(
      (base.morphs[bm] ?? 0) + range('build'),
      6,
    );
    for (const id of ids)
      for (const x of [-100, 100]) {
        const g = expressGenes(preset(id), { g: all(x) }).genome;
        expect(g.size).toBeGreaterThanOrEqual(LIMITS.size[0]);
        expect(g.size).toBeLessThanOrEqual(LIMITS.size[1]);
        for (const p of g.parts) expect(p.scale).toBeLessThanOrEqual(LIMITS.partScale[1]);
        for (const c of Object.values(g.palette)) if (c) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      }
  });

  it('shifts every colour but the eyes', () => {
    const base = sanitizeGenome({
      ...preset('gillfinch'),
      palette: { ...preset('gillfinch').palette, eye: '#3060c0' },
    });
    const out = expressGenes(base, { g: only('hue', 100) }).genome;
    expect(out.palette.back).toBe(shiftColour(base.palette.back, range('hue')));
    expect(out.palette.back).not.toBe(base.palette.back);
    expect(out.palette.eye).toBe('#3060c0');
  });

  it('a variety’s drift adds to the individual’s genes', () => {
    expect(geneValues({ g: only('size', 30), drift: { size: 40 } }).size).toBeCloseTo(0.7);
  });

  it('quirks: a missing antenna (one of a pair), never an eye, and only if the species allows it', () => {
    const moth = sanitizeGenome(preset('lunamoth'));
    const antenna = moth.parts.findIndex((p) => p.type.startsWith('feeler.')) + 1;
    const eye = moth.parts.findIndex((p) => p.type.startsWith('eye.')) + 1;
    const a = expressGenes(moth, { q: { missing: antenna }, seed: 1 }).instance;
    expect(a.missing).toEqual({ part: antenna - 1, side: 'R' });
    expect(expressGenes(moth, { q: { missing: antenna }, seed: 0 }).instance.missing?.side).toBe('L');
    expect(expressGenes(moth, { q: { missing: eye } }).instance.missing).toBeNull();
    expect(expressGenes(moth, { q: { missing: 99 } }).instance.missing).toBeNull();
    const forbids = { ...preset('lunamoth'), dna: { forbid: ['missing', 'nonsense'] } };
    expect(sanitizeGenome(forbids).dna).toEqual({ forbid: ['missing'] });
    expect(expressGenes(forbids, { q: { missing: antenna } }).instance.missing).toBeNull();
  });

  it('quirks: a damaged wing and an odd eye colour', () => {
    const moth = sanitizeGenome({
      ...preset('lunamoth'),
      palette: { ...preset('lunamoth').palette, eye: '#3060c0' },
    });
    const wing = moth.parts.findIndex((p) => p.type.startsWith('wings.')) + 1;
    const i = expressGenes(moth, { q: { damaged: wing, oddEye: 100 }, seed: 3 }).instance;
    expect(i.damaged?.part).toBe(wing - 1);
    expect(i.damaged?.nick).toBeGreaterThanOrEqual(0);
    // a coloured species eye: turned by the quirk's hue, kept clear and light
    expect(i.oddEye?.colour).toMatch(/^#[0-9a-f]{6}$/);
    expect(i.oddEye?.colour).not.toBe('#3060c0');
  });
  it('an odd eye reads even when the species eye is white (the iris is in the texture)', () => {
    const finch = sanitizeGenome(preset('gillfinch'));
    const c = expressGenes(finch, { q: { oddEye: 100 }, seed: 4 }).instance.oddEye?.colour ?? '';
    const n = parseInt(c.slice(1), 16),
      ch = [n >> 16, (n >> 8) & 255, n & 255];
    expect(Math.max(...ch) - Math.min(...ch)).toBeGreaterThan(60); // clearly coloured, not white or grey
    expect(c).not.toBe(expressGenes(finch, { q: { oddEye: -100 }, seed: 4 }).instance.oddEye?.colour);
  });
});

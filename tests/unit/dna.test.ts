// Creature DNA (src/sim/dna.ts, survival.md §16.4): individuals on top of species, breeding, light selection from
// predators and hunters, gene pools over time, drift becoming a named variety. Fast-forwarded in-process.
import { describe, it, expect } from 'vitest';
import {
  addSpecies,
  addVariant,
  createState,
  enableDna,
  genePool,
  proposeVariant,
  step,
  take,
  takeIndividual,
  type PopulationState,
  type SpeciesDef,
} from '../../src/sim/population.ts';
import {
  DNA,
  breed,
  checkGeneRules,
  meatFactor,
  parseGeneRules,
  poolOf,
  visibility,
  type Individual,
} from '../../src/sim/dna.ts';
import { createRng } from '../../src/sim/rng.ts';
import ecosystem from '../../content/rules/ecosystem.json' with { type: 'json' };
// Visuals' gene rules (the single source).
import genesData from '../../content/rules/genes.json' with { type: 'json' };

const genes = parseGeneRules(genesData);
const G = Object.fromEntries(genes.genes.map((g, i) => [g.id, i])) as Record<string, number>;
const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const plants = { grass: { biomass: 2000, cap: 2500, regrow: 0.5 } };
const parts = ['eye.round', 'antenna.whip', 'wing.leaf', 'tail.fan'];
const hopper: SpeciesDef = {
  id: 'puffhopper',
  role: 'grazer',
  diet: ['plant:grass'],
  population: { start: 150, growth: 0.15, cap: 200, minViable: 6 },
  dna: { parts },
};
const hound: SpeciesDef = {
  id: 'thistlehound',
  role: 'predator',
  diet: ['puffhopper'],
  population: { start: 12, growth: 0.08, cap: 25, minViable: 2 },
  dna: { parts: ['eye.round', 'tail.fan'] },
};

const world = (seed = 'w', ...defs: SpeciesDef[]): PopulationState => {
  let s = createState(T0, plants);
  for (const d of defs.length ? defs : [hopper]) s = addSpecies(s, d);
  return enableDna(s, seed);
};
const mean = (s: PopulationState, id: string, gene: string) =>
  poolOf(s.dna!.individuals[id] ?? [], genes.genes.length).mean[G[gene]!]!;

/** Days of living, with an optional daily hunt; returns the final state. */
function run(s: PopulationState, days: number, rngSeed: string, huntPerDay = 0): PopulationState {
  const r = createRng(rngSeed);
  for (let d = 0; d < days; d++) {
    s = step(s, DAY, r, { genes });
    if (huntPerDay) s = take(s, 'puffhopper', huntPerDay, s.now, { genes }).state;
  }
  return s;
}

describe('gene rules', () => {
  it('the rules parse and have the genes the sim selects on', () => {
    expect(checkGeneRules(genes)).toEqual([]);
  });

  it("an individual's range never exceeds tier 0 (species-wide change still follows the tiers)", () => {
    const t0 = ecosystem.variantTiers.tiers[0]!;
    const range = (id: string) => genes.genes[G[id]!]!.range;
    expect(range('hue')).toBeLessThanOrEqual(t0.hue);
    expect(range('size')).toBeLessThanOrEqual(t0.size);
    expect(range('build')).toBeLessThanOrEqual(t0.morph);
    expect(range('patternScale')).toBeLessThanOrEqual(t0.patternScale);
    expect(range('partScale')).toBeLessThanOrEqual(t0.partScale);
  });
});

describe('individuals', () => {
  it('without the gene rules nothing changes: DNA stays as it was', () => {
    const s = world();
    const after = step(s, 10 * DAY, createRng('x'));
    expect(after.dna).toEqual(s.dna);
  });

  it('same seed, same individuals and gene pools', () => {
    expect(run(world('a'), 120, 'r')).toEqual(run(world('a'), 120, 'r'));
    expect(run(world('a'), 120, 'r').dna).not.toEqual(run(world('b'), 120, 'r').dna);
  });

  it('over two years: one individual per whole animal, genes in range, eyes untouched, history bounded', () => {
    let s = world('inv', hopper, hound);
    const r = createRng('inv');
    for (let d = 0; d < 730; d++) {
      s = step(s, DAY, r, { genes });
      if (d % 30 !== 0) continue;
      for (const [id, sp] of Object.entries(s.species)) {
        const list = s.dna!.individuals[id] ?? [];
        expect(list.length, `${id} day ${d}`).toBe(Math.floor(sp.count + 1e-9));
        const eyes = (sp.def.dna?.parts ?? []).flatMap((t, i) => (t.startsWith('eye.') ? [i + 1] : []));
        for (const ind of list) {
          for (const g of ind.g) expect(Math.abs(g)).toBeLessThanOrEqual(DNA.geneMax);
          expect(eyes).not.toContain(ind.q?.missing);
          expect(eyes).not.toContain(ind.q?.damaged);
        }
      }
    }
    expect(genePool(s, 'puffhopper').length).toBeLessThanOrEqual(DNA.dailyKeep + DNA.weeklyMax);
    expect(
      new Set(
        Object.values(s.dna!.individuals)
          .flat()
          .map((i) => i.id),
      ).size,
    ).toBe(Object.values(s.dna!.individuals).flat().length);
  });

  it('a child takes each gene from its parents (or between them), within the mutation step', () => {
    const r = createRng('kids');
    const a: Individual = { id: 1, seed: 1, born: 0, g: [80, -60, 40, 0, 100, -100, 20], q: { damaged: 2 } };
    const b: Individual = { id: 2, seed: 2, born: 0, g: [-80, 60, 40, 30, -100, 100, 20], q: { damaged: 3 } };
    for (let k = 0; k < 300; k++) {
      const c = breed(genes, { parts }, r, a, b);
      c.g.forEach((x, i) => {
        const lo = Math.min(a.g[i]!, b.g[i]!) - DNA.mutationMax;
        const hi = Math.max(a.g[i]!, b.g[i]!) + DNA.mutationMax;
        expect(x).toBeGreaterThanOrEqual(Math.max(lo, -DNA.geneMax));
        expect(x).toBeLessThanOrEqual(Math.min(hi, DNA.geneMax));
      });
      expect(c.q?.damaged, 'damage is never inherited').toBeUndefined();
    }
  });

  it('congenital quirks appear and are passed on; a species can forbid them', () => {
    const s = run(world('q'), 365, 'q');
    const list = s.dna!.individuals.puffhopper!;
    expect(list.some((i) => i.q?.missing !== undefined)).toBe(true);
    const none = run(
      world('q', { ...hopper, dna: { parts, forbid: ['missing', 'oddEye', 'damaged'] } }),
      365,
      'q',
    );
    expect(none.dna!.individuals.puffhopper!.every((i) => i.q === undefined)).toBe(true);
  });
});

describe('selection', { timeout: 30_000 }, () => {
  it('visibility and meat follow the genes', () => {
    const ind = (light: number, contrast: number, size: number): Individual => ({
      id: 1,
      seed: 1,
      born: 0,
      g: [0, light, contrast, size, 0, 0, 0],
    });
    expect(visibility(ind(-100, -100, 0), genes)).toBeLessThan(visibility(ind(100, 100, 0), genes));
    // From the size gene's range, whatever visuals sets it to (0.1 → ±10% size → about ±30% meat).
    const size = genes.genes[G.size!]!.range;
    expect(meatFactor(ind(0, 0, 100), genes)).toBeCloseTo((1 + size) ** 3);
    expect(meatFactor(ind(0, 0, -100), genes)).toBeCloseTo((1 - size) ** 3);
    expect(meatFactor(ind(0, 0, 0), genes)).toBe(1);
  });

  it('a hunted species drifts less visible (darker, plainer) and smaller than an unhunted one', () => {
    // Selection is light on purpose (Azia): compare the visibility genes together and average two seeds.
    let vis = 0;
    let size = 0;
    for (const seed of ['drift', 's3']) {
      const control = run(world(seed), 365, seed);
      const hunted = run(world(seed), 365, seed, 6);
      const v = (s: PopulationState) => mean(s, 'puffhopper', 'light') + mean(s, 'puffhopper', 'contrast');
      vis += v(hunted) - v(control);
      size += mean(hunted, 'puffhopper', 'size') - mean(control, 'puffhopper', 'size');
      if (process.env.DEBUG_DNA)
        for (const [k, s] of [
          ['control', control],
          ['hunted', hunted],
        ] as const)
          console.log(
            seed,
            k,
            ['light', 'contrast', 'size', 'hue', 'build']
              .map((g) => `${g} ${mean(s, 'puffhopper', g).toFixed(1)}`)
              .join(', '),
          );
    }
    expect(vis / 2).toBeLessThan(-10);
    expect(size / 2).toBeLessThan(-10);
  });

  it('neutral genes show no systematic push from hunting (averaged over seeds)', () => {
    let diff = 0;
    for (const seed of ['n1', 'n2', 'n3', 'n4']) {
      const c = run(world(seed), 240, seed);
      const h = run(world(seed), 240, seed, 6);
      diff += mean(h, 'puffhopper', 'hue') - mean(c, 'puffhopper', 'hue');
    }
    // Random drift grows with the founders' spread; selection would push far past this.
    expect(Math.abs(diff / 4)).toBeLessThan(0.3 * DNA.foundSpread);
  });

  it('predators push their prey towards camouflage too', () => {
    // A few predators that don't crash the prey (a crash resets the gene pool through migrants): 12 hounds eating
    // RULES.catchRate (0.4) a day each, about 5 puffhoppers a day.
    const steady: SpeciesDef = { ...hound, population: { start: 12, growth: 0.05, cap: 12, minViable: 1 } };
    const alone = run(world('pred', hopper), 365, 'pred');
    const hunted = run(world('pred', hopper, steady), 365, 'pred');
    const vis = (s: PopulationState) => mean(s, 'puffhopper', 'light') + mean(s, 'puffhopper', 'contrast');
    expect(vis(hunted)).toBeLessThan(vis(alone) - 10);
  });

  it('a player can hunt one creature they picked, under the same caps', () => {
    let s = run(world('one'), 5, 'one');
    const target = s.dna!.individuals.puffhopper![3]!;
    const r = takeIndividual(s, 'puffhopper', target.id, s.now, genes);
    expect(r.taken?.id).toBe(target.id);
    s = r.state;
    expect(s.dna!.individuals.puffhopper!.some((i) => i.id === target.id)).toBe(false);
    expect(takeIndividual(s, 'puffhopper', target.id, s.now, genes).reason).toBe('not here');
    const seasonal = world('one', { ...hopper, season: { startDay: 0, endDay: 0, townCap: 1 } });
    const later = step(seasonal, DAY * 2, createRng('s'), { genes });
    const id = later.dna!.individuals.puffhopper![0]!.id;
    expect(takeIndividual(later, 'puffhopper', id, T0 + 100 * DAY, genes).reason).toBe('out of season');
  });
});

describe('drift becomes a named variety', { timeout: 30_000 }, () => {
  /** A population already far along the light gene, lived in for driftDays + 1 so its pool history shows it. */
  function drifted(): PopulationState {
    let s = world('var');
    s = step(s, 1000, createRng('found'), { genes });
    for (const i of s.dna!.individuals.puffhopper!) i.g[G.light!] = -80 + (i.id % 7);
    return run(s, DNA.driftDays + 1, 'live');
  }

  it('is proposed through the variant flow, and splits off carrying its drift', () => {
    let s = drifted();
    const r = createRng('propose');
    let p = null;
    for (let d = 0; d < 400 && !p; d++) p = proposeVariant(s, r, s.now + d * 1000, { genes });
    expect(p?.parent).toBe('puffhopper');
    expect(p!.drift!.light).toBeLessThanOrEqual(-DNA.driftThreshold);
    const before = s.species.puffhopper!.count;
    s = addVariant(s, 'puffhopper', 'puffhopper-dusk', s.now, { genes, drift: true, seed: p!.seed });
    const v = s.species['puffhopper-dusk']!;
    expect(v.def.drift!.light).toBeLessThanOrEqual(-DNA.driftThreshold);
    expect(s.species.puffhopper!.count + v.count).toBeCloseTo(before);
    const vl = s.dna!.individuals['puffhopper-dusk']!;
    expect(vl.length).toBe(Math.floor(v.count));
    expect(Math.abs(poolOf(vl, genes.genes.length).mean[G.light!]!)).toBeLessThan(5); // re-centred
    s = step(s, DAY, createRng('after'), { genes });
    for (const [id, sp] of Object.entries(s.species))
      expect(s.dna!.individuals[id]!.length).toBe(Math.floor(sp.count + 1e-9));
  });

  it('respects the tier weekly cap like any variant', () => {
    let s = drifted();
    const cap = ecosystem.variantTiers.tiers[0]!.perWeek;
    for (let i = 0; i < cap; i++)
      s = addVariant(s, 'puffhopper', `pv-${i}`, s.now + i, { genes, drift: true });
    const r = createRng('capped');
    for (let d = 0; d < 200; d++) expect(proposeVariant(s, r, s.now + 10, { genes })).toBeNull();
  });
});

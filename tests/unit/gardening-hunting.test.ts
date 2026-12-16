// The gardening and hunting hooks (src/sim/skills/gardening.ts, hunting.ts; survival.md §16.4, living-npcs.md §14.5e).
import { describe, it, expect } from 'vitest';
import { freshness, type Inventory } from '../../shared/items.ts';
import { parseGeneRules } from '../../src/sim/dna.ts';
import {
  addSpecies,
  createState,
  enableDna,
  step,
  type PopulationState,
  type SpeciesDef,
} from '../../src/sim/population.ts';
import { createRng } from '../../src/sim/rng.ts';
import { failChance, harvest, plant, stage, water, type Plot } from '../../src/sim/skills/gardening.ts';
import { hunt } from '../../src/sim/skills/hunting.ts';
import genesData from '../../content/rules/genes.json' with { type: 'json' };
import { CROPS, DAY, DEFS, HOUR, HUNT, T0 } from './fixtures/survival.ts';

const moon = CROPS.get('moon-seed');
const star = CROPS.get('star-seed');
if (!moon || !star) throw new Error('fixture crops');

describe('gardening', () => {
  const planted = (): Plot => plant({ id: 'p' }, moon, 0, DEFS, T0, createRng('g')).plot;

  it('grows to ripe after its time if watered; thirsty after a day; wilts at 48 h dry; dead at 96 h', () => {
    const p = planted();
    expect(stage(p, moon, T0 + HOUR)).toBe('growing');
    expect(stage(p, moon, T0 + 25 * HOUR)).toBe('thirsty');
    expect(stage(p, moon, T0 + 47 * HOUR)).toBe('thirsty');
    expect(stage(p, moon, T0 + 48 * HOUR)).toBe('wilting');
    expect(stage(p, moon, T0 + 96 * HOUR)).toBe('dead');
    const watered = water(p, moon, T0 + 24 * HOUR).plot;
    expect(stage(watered, moon, T0 + 48 * HOUR)).toBe('ripe');
  });

  it('harvest gives the crop (fresh now) and sometimes a seed back, with XP; the plot is empty after', () => {
    const p = water(planted(), moon, T0 + 24 * HOUR).plot;
    let seeds = 0;
    for (let i = 0; i < 400; i++) {
      const r = harvest(p, moon, DEFS, T0 + 48 * HOUR, createRng(`h${i}`));
      const crop = r.found[0];
      expect(crop?.item).toBe('moonbloom');
      expect(crop?.qty).toBeGreaterThanOrEqual(2);
      expect(crop?.qty).toBeLessThanOrEqual(4);
      if (r.found.some((f) => f.item === 'moon-seed')) seeds++;
      expect(r.plot).toEqual({ id: 'p' });
      expect(r.xp).toBeGreaterThan(0);
    }
    expect(seeds / 400).toBeGreaterThan(0.4);
    expect(seeds / 400).toBeLessThan(0.6);
    expect(harvest(p, moon, DEFS, T0 + 10 * HOUR, createRng('x')).reason).toBe('not ripe');
  });

  it('a dead plot is cleared with nothing; dead plants cannot be watered back', () => {
    const p = planted();
    expect(water(p, moon, T0 + 100 * HOUR).reason).toBe('dead');
    expect(harvest(p, moon, DEFS, T0 + 100 * HOUR, createRng('x'))).toMatchObject({
      found: [],
      reason: 'dead',
    });
  });

  it('rare seeds need a higher gardening level, else the planting may fail', () => {
    expect(failChance(DEFS, 'moon-seed', 0)).toBe(0);
    expect(failChance(DEFS, 'star-seed', 30)).toBe(0);
    expect(failChance(DEFS, 'star-seed', 20)).toBeCloseTo(0.5);
    let ok = 0;
    for (let i = 0; i < 1000; i++)
      if (!plant({ id: 'p' }, star, 20, DEFS, T0, createRng(`f${i}`)).reason) ok++;
    expect(ok).toBeGreaterThan(430);
    expect(ok).toBeLessThan(570);
    expect(plant(planted(), moon, 0, DEFS, T0, createRng('o')).reason).toBe('occupied');
  });
});

describe('hunting with the knife', () => {
  const genes = parseGeneRules(genesData);
  const def = (season?: SpeciesDef['season']): SpeciesDef => ({
    id: 'puffhopper',
    role: 'grazer',
    diet: ['plant:grass'],
    population: { start: 60, growth: 0.1, cap: 100, minViable: 6 },
    dna: { parts: ['eye.round', 'tail.fan'] },
    ...(season && { season }),
  });
  const world = (season?: SpeciesDef['season']): PopulationState => {
    let s = createState(T0, { grass: { biomass: 2000, cap: 2500, regrow: 0.5 } });
    s = enableDna(addSpecies(s, def(season)), 'hunt');
    return step(s, DAY, createRng('r'), { genes });
  };
  const knife: Inventory = { capacity: 12, items: [{ item: 'knife', qty: 1 }] };
  const firstId = (s: PopulationState) => s.dna?.individuals.puffhopper?.[0]?.id ?? -1;

  it('needs a knife', () => {
    const s = world();
    const r = hunt(s, { capacity: 12, items: [] }, HUNT, firstId(s), s.now, genes, DEFS, createRng('k'));
    expect(r.reason).toBe('no knife');
    expect(r.population).toBe(s);
  });

  it('takes that creature: meat by its size, made now so it spoils, drops by chance, XP, one fewer alive', () => {
    const s = world();
    const id = firstId(s);
    const r = hunt(s, knife, HUNT, id, s.now, genes, DEFS, createRng('k'));
    expect(r.reason).toBeUndefined();
    const meat = r.found[0];
    expect(meat?.item).toBe('puffhopper-meat');
    expect(meat?.qty).toBeGreaterThanOrEqual(2);
    expect(meat?.qty).toBeLessThanOrEqual(4);
    expect(meat?.madeAt).toBe(s.now);
    const meatDef = DEFS.get('puffhopper-meat');
    if (!meatDef || !meat) throw new Error('meat');
    expect(freshness(meatDef, meat, s.now + 40 * HOUR)).toBe('rotten');
    expect(r.xp).toBeGreaterThan(0);
    expect(r.population.species.puffhopper?.count).toBe((s.species.puffhopper?.count ?? 0) - 1);
    expect(r.population.dna?.individuals.puffhopper?.some((i) => i.id === id)).toBe(false);
    expect(hunt(r.population, knife, HUNT, id, s.now, genes, DEFS, createRng('k')).reason).toBe('not here');
  });

  it("seasons and the town's cap come from the population model", () => {
    // T0's day of the year is 28
    const out = world({ startDay: 100, endDay: 200, townCap: 5 });
    expect(hunt(out, knife, HUNT, firstId(out), out.now, genes, DEFS, createRng('k')).reason).toBe(
      'out of season',
    );
    let s = world({ startDay: 0, endDay: 364, townCap: 2 });
    for (let i = 0; i < 2; i++)
      s = hunt(s, knife, HUNT, firstId(s), s.now, genes, DEFS, createRng(`c${i}`)).population;
    expect(hunt(s, knife, HUNT, firstId(s), s.now, genes, DEFS, createRng('c')).reason).toBe(
      'season cap reached',
    );
  });
});

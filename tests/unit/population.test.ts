// Population model tests (vitest, like the sim island on the server branch;
// ported one-to-one from node:test, assertions unchanged).
import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  createState,
  addSpecies,
  step,
  take,
  proposeVariant,
  addVariant,
  RULES,
  type SpeciesDef,
  type Rng,
} from '../../src/sim/population.ts';

// sfc32, the same generator as src/sim/rng.ts on the server branch
function createRng(seed: number): Rng {
  let a = seed >>> 0,
    b = 0x9e3779b9,
    c = 0x243f6a88,
    d = 0xb7e15162;
  const next = (): number => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    const t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    const r = (t + d) | 0;
    c = (c + r) | 0;
    return (r >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  return { next, int: (n) => Math.floor(next() * n), pick: (arr) => arr[Math.floor(next() * arr.length)]! };
}

const DAY = RULES.dayMs;
const T0 = 1_800_000_000_000;
const plants = { grass: { biomass: 300, cap: 400, regrow: 0.3 } };
const hopper: SpeciesDef = {
  id: 'puffhopper',
  role: 'grazer',
  diet: ['plant:grass'],
  population: { start: 40, growth: 0.12, cap: 120, minViable: 6 },
  foodSource: true,
};
const hound: SpeciesDef = {
  id: 'thistlehound',
  role: 'predator',
  diet: ['puffhopper'],
  population: { start: 4, growth: 0.06, cap: 20, minViable: 2 },
};

test('a species unknown to the code can be added mid-run and takes part in the food web', () => {
  let s = addSpecies(createState(T0, plants), hopper);
  s = step(s, 10 * DAY, createRng(1));
  const manifested: SpeciesDef = {
    id: 'glassmoth-7f3a',
    role: 'grazer',
    diet: ['plant:grass'],
    population: { start: 10, growth: 0.2, cap: 60, minViable: 4 },
  };
  s = addSpecies(s, manifested, s.now);
  assert.ok(s.species['glassmoth-7f3a']);
  const grassBefore = s.plants.grass!.biomass;
  s = step(s, 10 * DAY, createRng(2));
  assert.ok(s.species['glassmoth-7f3a']!.count > 0);
  assert.notEqual(s.plants.grass!.biomass, grassBefore);
});

test('state is plain JSON and the model is deterministic', () => {
  const run = () =>
    step(addSpecies(addSpecies(createState(T0, plants), hopper), hound), 30 * DAY, createRng(42));
  const a = run(),
    b = run();
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
  assert.deepEqual(a, b);
});

test('one big step and many small steps agree closely', () => {
  const s0 = addSpecies(addSpecies(createState(T0, plants), hopper), hound);
  const big = step(s0, 7 * DAY, createRng(3));
  let small = s0;
  const r = createRng(3);
  for (let i = 0; i < 7 * 24; i++) small = step(small, DAY / 24, r);
  assert.ok(Math.abs(big.species.puffhopper!.count - small.species.puffhopper!.count) < 3);
});

test('predators boom on plentiful prey, then fall back when prey runs short', () => {
  let s = addSpecies(createState(T0, plants), {
    ...hopper,
    population: { ...hopper.population, start: 120 },
  });
  s = addSpecies(s, { ...hound, population: { ...hound.population, start: 3, growth: 0.25 } });
  const hounds: number[] = [];
  const r = createRng(7);
  for (let d = 0; d < 120; d++) {
    s = step(s, DAY, r);
    hounds.push(s.species.thistlehound!.count);
  }
  const peak = Math.max(...hounds);
  assert.ok(peak > 6, `hounds should grow, peak ${peak}`);
  assert.ok(hounds[hounds.length - 1]! < peak, 'hounds fall back after the peak');
  for (let d = 0; d < 240; d++) s = step(s, DAY, r);
  assert.ok(
    s.species.thistlehound!.count > 0.5 && s.species.puffhopper!.count > 1,
    'predator and prey keep cycling instead of dying out',
  );
});

test('overhunting a food source never wipes it out, and it recovers', () => {
  let s = addSpecies(createState(T0, plants), hopper);
  for (let i = 0; i < 30; i++) s = take(s, 'puffhopper', 100).state;
  assert.ok(s.species.puffhopper!.count >= 1, 'a food source keeps at least one');
  s = step(s, 60 * DAY, createRng(5));
  assert.ok(s.species.puffhopper!.count > 10, `recovers, got ${s.species.puffhopper!.count}`);
});

test('protected species: nothing out of season, and the town cap in season', () => {
  const veil: SpeciesDef = {
    id: 'veilwing',
    role: 'grazer',
    diet: ['plant:grass'],
    population: { start: 50, growth: 0.05, cap: 80, minViable: 8 },
    season: { startDay: 100, endDay: 130, townCap: 5 },
  };
  const s = addSpecies(createState(T0, plants), veil);
  const out = take(s, 'veilwing', 1, 50 * DAY);
  assert.equal(out.taken, 0);
  assert.equal(out.reason, 'out of season');
  const a = take(s, 'veilwing', 3, 110 * DAY);
  const b = take(a.state, 'veilwing', 9, 111 * DAY);
  assert.equal(a.taken + b.taken, 5);
  assert.equal(take(b.state, 'veilwing', 1, 112 * DAY).reason, 'season cap reached');
});

test('ecosystem variants respect the weekly cap', () => {
  let s = addSpecies(createState(T0, plants), {
    ...hopper,
    population: { ...hopper.population, start: 100 },
  });
  let made = 0;
  for (let i = 0; i < 6; i++) {
    const before = Object.keys(s.species).length;
    s = addVariant(s, 'puffhopper', `puffhopper-v${i}`, T0 + i * 1000);
    if (Object.keys(s.species).length > before) made++;
  }
  assert.equal(made, RULES.variantsPerWeek);
  s = addVariant(s, 'puffhopper', 'puffhopper-later', T0 + 8 * DAY);
  assert.ok(s.species['puffhopper-later'], 'allowed again a week later');
  s = addVariant(s, 'puffhopper', 'puffhopper-later2', T0 + 8 * DAY + 500); // fills this week's cap
  // proposals respect the cap too
  let proposals = 0;
  const r = createRng(9);
  for (let d = 0; d < 200; d++) if (proposeVariant(s, r, T0 + 8 * DAY + 1000)) proposals++;
  assert.equal(proposals, 0, "no proposals while this week's cap is used");
});

test('data cannot break the budget: caps are clamped and the creature total is capped', () => {
  let s = createState(T0, plants);
  s = addSpecies(s, {
    ...hopper,
    id: 'swarm',
    population: { start: 99999, growth: 9, cap: 99999, minViable: 0 },
  });
  assert.ok(s.species.swarm!.def.population.cap <= RULES.maxSpeciesCap);
  assert.ok(s.species.swarm!.def.population.growth <= 0.5);
  for (let i = 0; i < 10; i++)
    s = addSpecies(s, {
      ...hopper,
      id: `x${i}`,
      population: { start: 400, growth: 0.5, cap: 400, minViable: 0 },
    });
  s = step(s, 5 * DAY, createRng(4));
  const total = Object.values(s.species).reduce((n, sp) => n + sp.count, 0);
  assert.ok(total <= RULES.maxTotalCreatures + 1e-6);
  assert.equal(addSpecies(s, hopper).log.at(-1)?.kind, 'added');
  assert.equal(addSpecies(addSpecies(s, hopper), hopper).log.at(-1)?.kind, 'refused');
});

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
  variantTier,
  parseVariantTiers,
  type SpeciesDef,
  type Rng,
} from '../../src/sim/population.ts';
import { createRng as simRng } from '../../src/sim/rng.ts';
import ecosystem from '../../content/rules/ecosystem.json' with { type: 'json' };
// Visuals' module; if P2 moves it, whichever PR merges second fixes this path.
import { CEILINGS, tierFor, townAwakening } from '../../src/creatures/ecosystem.js';
import golden from './population.golden.json' with { type: 'json' };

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
  assert.equal(s.species.puffhopper!.count, hopper.population.minViable, 'hunting stops at minViable');
  assert.equal(take(s, 'puffhopper', 1).reason, 'too few left to hunt');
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
  assert.equal(made, variantTier(0).perWeek);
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

// ---- Variant tiers (§14.13): caps from content/rules/ecosystem.json, tier from the town's awakening ----

const grazer = (id: string, start: number): SpeciesDef => ({
  id,
  role: 'grazer',
  diet: ['plant:grass'],
  population: { start, growth: 0.12, cap: 120, minViable: 6 },
});
const three = () => {
  let s = createState(T0, plants);
  for (const id of ['puffhopper', 'glimmerbug', 'reedling']) s = addSpecies(s, grazer(id, 60));
  return s;
};

/** 400 days of proposals and variants; the same run recorded from main before tiers existed. */
function goldenRun(seed: string, opts?: { tier?: number }) {
  let s = three();
  const r = simRng(seed);
  const out: string[] = [];
  for (let d = 0; d < 400; d++) {
    const now = T0 + d * DAY;
    const p = opts ? proposeVariant(s, r, now, opts) : proposeVariant(s, r, now);
    if (p) {
      out.push(`${d}:${p.parent}:${p.seed}`);
      s = opts
        ? addVariant(s, p.parent, `${p.parent}-v${d}`, now, opts)
        : addVariant(s, p.parent, `${p.parent}-v${d}`, now);
    }
    s = step(s, DAY, r);
  }
  const counts = Object.fromEntries(
    Object.entries(s.species).map(([k, v]) => [k, Math.round(v.count * 1e6) / 1e6]),
  );
  return { out, counts, species: Object.keys(s.species).length };
}

test('tier 0 (and no tier) draws exactly what the sim drew before tiers: same seed, same output', () => {
  for (const seed of ['a', 'b'] as const) {
    assert.deepEqual(goldenRun(`golden-${seed}`), golden[seed]);
    assert.deepEqual(goldenRun(`golden-${seed}`, { tier: 0 }), golden[seed]);
  }
});

test("the sim's ceilings equal visuals' CEILINGS, so the safety net can't drift", () => {
  assert.equal(RULES.maxVariantsPerWeek, CEILINGS.perWeek);
  assert.equal(RULES.maxVariantChancePerDay, CEILINGS.chancePerDay);
  assert.equal(RULES.maxHybrid, CEILINGS.hybrid);
});

test('each tier reads its caps from content/rules/ecosystem.json; out-of-range tiers clamp', () => {
  const tiers = ecosystem.variantTiers.tiers;
  tiers.forEach((t, i) => {
    assert.deepEqual(variantTier(i), {
      tier: i,
      perWeek: t.perWeek,
      chancePerDay: t.chancePerDay,
      hybrid: t.hybrid,
    });
  });
  assert.equal(variantTier(-3).tier, 0);
  assert.equal(variantTier(99).tier, tiers.length - 1);
  assert.equal(variantTier(Number.NaN).tier, 0);
});

test('bad tier data fails loudly; values over the ceilings are clamped', () => {
  const bad = structuredClone(ecosystem) as { variantTiers: { tiers: Record<string, unknown>[] } };
  bad.variantTiers.tiers[1]!.perWeek = 'lots';
  assert.throws(() => parseVariantTiers(bad));
  const swapped = structuredClone(ecosystem);
  swapped.variantTiers.tiers.reverse();
  assert.throws(() => parseVariantTiers(swapped), /numbered/);
  const greedy = structuredClone(ecosystem);
  greedy.variantTiers.tiers[0]!.perWeek = 50;
  assert.equal(parseVariantTiers(greedy)[0]!.perWeek, RULES.maxVariantsPerWeek);
});

test("the weekly cap is the tier's: a higher tier allows more variants a week", () => {
  for (const tier of [0, 2, 5]) {
    let s = addSpecies(createState(T0, plants), {
      ...hopper,
      population: { ...hopper.population, start: 120 },
    });
    let made = 0;
    for (let i = 0; i < 12; i++) {
      const before = Object.keys(s.species).length;
      s = addVariant(s, 'puffhopper', `v${i}`, T0 + i * 1000, { tier });
      if (Object.keys(s.species).length > before) made++;
    }
    assert.equal(made, variantTier(tier).perWeek, `tier ${tier}`);
  }
});

test('higher tiers propose variants more often (rates are data)', () => {
  const proposals = (tier: number) => {
    const r = simRng('rate');
    let n = 0;
    for (let d = 0; d < 3000; d++) if (proposeVariant(three(), r, T0 + d * DAY, { tier })) n++;
    return n;
  };
  assert.ok(proposals(5) > proposals(0) * 1.8, 'tier 5 (0.22/day) well above tier 0 (0.08/day)');
});

test('hybrids: only tiers with hybrid > 0 give a mate, which is another existing species; it is stored', () => {
  const mates = (tier: number) => {
    const r = simRng('hybrid');
    const found: { parent: string; mate: string }[] = [];
    for (let d = 0; d < 3000; d++) {
      const p = proposeVariant(three(), r, T0 + d * DAY, { tier });
      if (p?.mate) found.push({ parent: p.parent, mate: p.mate });
      if (p) assert.equal(p.tier, tier);
    }
    return found;
  };
  for (const t of [0, 1, 2, 3]) assert.equal(mates(t).length, 0, `tier ${t}`);
  const h = mates(4);
  assert.ok(h.length > 0);
  for (const { parent, mate } of h) {
    assert.notEqual(mate, parent);
    assert.ok(['puffhopper', 'glimmerbug', 'reedling'].includes(mate));
  }
  const s = addVariant(three(), 'puffhopper', 'puff-x', T0, { tier: 4, seed: 123, mate: 'reedling' });
  assert.deepEqual(
    {
      parent: s.species['puff-x']!.def.parent,
      seed: s.species['puff-x']!.def.seed,
      tier: s.species['puff-x']!.def.tier,
      mate: s.species['puff-x']!.def.mate,
    },
    { parent: 'puffhopper', seed: 123, tier: 4, mate: 'reedling' },
  );
  assert.equal(s.log.at(-1)?.tier, 4);
  const gone = addVariant(three(), 'puffhopper', 'puff-y', T0, { tier: 4, mate: 'nobody' });
  assert.equal(gone.species['puff-y']!.def.mate, undefined, 'a mate that is not a species is dropped');
});

test("end to end: the tier comes from the town's awakening alone (tierFor(townAwakening(...)))", () => {
  const asleep = tierFor(townAwakening([0, 0], [0])).tier;
  const knowing = tierFor(townAwakening([90, 90], [])).tier; // no players yet: they're ignored
  assert.equal(tierFor(townAwakening([90, 90], [0])).tier, 3, 'unaware players hold the town back a little');
  assert.equal(asleep, 0);
  assert.equal(knowing, 4);
  const r = simRng('chain');
  let mated = 0;
  for (let d = 0; d < 2000; d++)
    if (proposeVariant(three(), r, T0 + d * DAY, { tier: knowing })?.mate) mated++;
  assert.ok(mated > 0);
});

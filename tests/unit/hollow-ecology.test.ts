// The whole hollow together (survival.md §16.4): all the creature presets (content/creatures/*.json with an
// ecology) on the real plants (content/rules/plants.json), DNA on, for 8 weeks and 6 seeds. Every species must stay
// at or above its minViable and none may sit pinned at its cap. Then the real v1 pressure (PM, 2026-12-16): 5
// settlers each hunting a meal a day, all from one species, for every hunted species in turn.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import genesData from '../../content/rules/genes.json' with { type: 'json' };
import { parseGeneRules } from '../../src/sim/dna.ts';
import { PLANT_FILE, PLANTS } from '../../src/sim/plants.ts';
import {
  addSpecies,
  createState,
  enableDna,
  step,
  take,
  type PopulationState,
  type Role,
  type SpeciesDef,
} from '../../src/sim/population.ts';
import { createRng } from '../../src/sim/rng.ts';

const DAY = 86_400_000;
const T0 = 1_800_000_000_000;
const WEEKS = 8;
const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f'];
const genes = parseGeneRules(genesData);

// The creature files' roles onto the model's (as backend1's src/sim/species.ts maps them for the server).
const ROLE: Record<string, Role> = {
  'seed eater': 'grazer',
  'filter feeder': 'grazer',
  flier: 'pollinator',
  hunter: 'predator',
};
interface Creature {
  ecology?: { role: string; diet: string[] };
  population?: SpeciesDef['population'];
}
const HUNTED = new Set(harvests.hunt.map((h) => h.species));
const CREATURES: SpeciesDef[] = readdirSync('content/creatures')
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map(
    (f) => [f.slice(0, -5), JSON.parse(readFileSync(`content/creatures/${f}`, 'utf8')) as Creature] as const,
  )
  .filter(([, c]) => c.ecology && c.population)
  .map(([id, c]) => ({
    id,
    role: ROLE[c.ecology!.role] ?? (c.ecology!.role as Role),
    diet: c.ecology!.diet,
    population: c.population!,
    foodSource: HUNTED.has(id),
  }));

function hollow(seed: string): PopulationState {
  let s = createState(T0, PLANTS());
  for (const d of CREATURES) s = addSpecies(s, d);
  return enableDna(s, `eco:${seed}`);
}

/** 8 weeks, a day at a time; `hunt` takes `perDay` from one species each day. Returns each species' lowest count
 *  after the first week (settling in) and the final state. */
function live(seed: string, hunt?: { id: string; perDay: number }) {
  let s = hollow(seed);
  const rng = createRng(`eco-run:${seed}`);
  const low: Record<string, number> = {};
  for (let d = 0; d < WEEKS * 7; d++) {
    if (hunt) s = take(s, hunt.id, hunt.perDay, s.now, { genes }).state;
    s = step(s, DAY, rng, { genes });
    if (d >= 7)
      for (const [id, sp] of Object.entries(s.species)) low[id] = Math.min(low[id] ?? Infinity, sp.count);
  }
  return { s, low };
}

const def = (id: string) => CREATURES.find((c) => c.id === id)!;

describe('the whole hollow for 8 weeks', { timeout: 120_000 }, () => {
  it('every plant a diet names is in plants.json', () => {
    const named = CREATURES.flatMap((c) =>
      c.diet.filter((d) => d.startsWith('plant:')).map((d) => d.slice(6)),
    );
    for (const p of named) expect(Object.keys(PLANT_FILE.plants), p).toContain(p);
  });

  it('left alone: every species stays at or above minViable, and none sits pinned at its cap', () => {
    for (const seed of SEEDS) {
      const { s, low } = live(seed);
      for (const c of CREATURES) {
        expect(low[c.id], `${c.id} (seed ${seed}) fell below minViable`).toBeGreaterThanOrEqual(
          c.population.minViable,
        );
        expect(s.species[c.id]!.count, `${c.id} (seed ${seed}) pinned at cap`).toBeLessThan(c.population.cap);
      }
    }
  });

  it('5 settlers each hunting a meal a day, all from one species: nothing goes below minViable', () => {
    for (const id of [...HUNTED].filter((h) => CREATURES.some((c) => c.id === h)))
      for (const seed of SEEDS.slice(0, 3)) {
        const { low } = live(seed, { id, perDay: 5 });
        for (const c of CREATURES)
          expect(low[c.id], `${c.id} under hunting of ${id} (seed ${seed})`).toBeGreaterThanOrEqual(
            def(c.id).population.minViable,
          );
      }
  });
});

// Creatures out near players (src/sim/creatures.ts): who's out, where, wandering, fleeing, sleeping, retiring.
import { CreatureState } from '../../shared/messages.ts';
import { describe, it, expect } from 'vitest';
import { CREATURES } from '../../src/sim/config.ts';
import {
  creatureId,
  creatureState,
  fleeRadiusFor,
  MODES,
  parseCreatureId,
  posAt,
  SpawnZones,
  spawnNear,
  stepCreatures,
  type Out,
  type PlayerPos,
} from '../../src/sim/creatures.ts';
import { parseGeneRules } from '../../src/sim/dna.ts';
import { addSpecies, createState, enableDna, step, type PopulationState } from '../../src/sim/population.ts';
import { createRng } from '../../src/sim/rng.ts';
import genesData from '../../content/rules/genes.json' with { type: 'json' };

const genes = parseGeneRules(genesData);
const DAY = 86_400_000;
const HOUR = 3_600_000;
/** 2027-01-15 12:00 in New York: day. Twelve hours later is midnight: night. */
const NOON = 1_800_000_000_000 + 9 * HOUR;

function world(): PopulationState {
  let s = createState(NOON - DAY, { grass: { biomass: 2000, cap: 2500, regrow: 0.5 } });
  s = addSpecies(s, {
    id: 'puffhopper',
    role: 'grazer',
    diet: ['plant:grass'],
    population: { start: 40, growth: 0.1, cap: 60, minViable: 6 },
    dna: { parts: ['eye.round'] },
  });
  s = addSpecies(s, {
    id: 'lampwing',
    role: 'pollinator',
    diet: ['plant:grass'],
    population: { start: 20, growth: 0.1, cap: 40, minViable: 4 },
    dna: { parts: ['eye.round'] },
  });
  return step(enableDna(s, 'c'), DAY, createRng('w'), { genes });
}

const zones = SpawnZones.parse({
  puffhopper: [
    { x: 0, z: 0, r: 20 },
    { x: 200, z: 0, r: 10 },
  ],
  lampwing: [{ x: 10, z: 10, r: 15 }],
});
const here: PlayerPos = { id: 'kip', x: 0, z: 0 };
const far: PlayerPos = { id: 'ada', x: 200, z: 0 };

describe('spawnNear', () => {
  it('tops a player up to outPerPlayer within their radius, from living individuals, in their zones', () => {
    const pop = world();
    const r = spawnNear(pop, zones, [here], {}, NOON, createRng('s'));
    const ids = Object.keys(r.out);
    expect(ids.length).toBe(CREATURES.outPerPlayer);
    expect([...r.added].sort()).toEqual([...ids].sort());
    for (const [id, c] of Object.entries(r.out)) {
      expect(
        pop.dna?.individuals[c.species]?.some((i) => i.id === c.ind),
        id,
      ).toBe(true);
      const zn = zones[c.species]?.[c.zone];
      if (!zn) throw new Error(id);
      expect(Math.hypot(c.motion.x - zn.x, c.motion.z - zn.z)).toBeLessThanOrEqual(zn.r + 1e-9);
      expect(Math.hypot(c.motion.x - here.x, c.motion.z - here.z)).toBeLessThanOrEqual(
        CREATURES.interestRadiusM,
      );
    }
    // nothing more is added while the player is full
    expect(spawnNear(pop, zones, [here], r.out, NOON + 1000, createRng('s2')).added).toEqual([]);
  });

  it('each player gets their own, and no individual is out twice', () => {
    const r = spawnNear(world(), zones, [here, far], {}, NOON, createRng('s'));
    const ids = Object.keys(r.out);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => (r.out[id]?.motion.x ?? 0) > 150).length).toBe(CREATURES.outPerPlayer);
  });

  it('never more out than are alive in a zone that is the only one near', () => {
    const tiny = SpawnZones.parse({ puffhopper: [{ x: 0, z: 0, r: 5 }] });
    const pop = world();
    const alive = pop.dna?.individuals.puffhopper?.length ?? 0;
    const players = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, x: 0, z: 0 }));
    const r = spawnNear(pop, tiny, players, {}, NOON, createRng('t'));
    expect(Object.keys(r.out).length).toBeLessThanOrEqual(Math.min(alive, CREATURES.maxOutTotal));
  });

  it('retires creatures nobody is near (left) and creatures that died (died), then tops up', () => {
    const pop = world();
    const r = spawnNear(pop, zones, [here, far], {}, NOON, createRng('s'));
    const kips = Object.entries(r.out).find(([, c]) => c.motion.x < 100);
    if (!kips || !pop.dna) throw new Error('none near Kip');
    const [deadId, dead] = kips;
    // Ada logs off; one of Kip's creatures dies.
    const after: PopulationState = {
      ...pop,
      dna: {
        ...pop.dna,
        individuals: {
          ...pop.dna.individuals,
          [dead.species]: (pop.dna.individuals[dead.species] ?? []).filter((i) => i.id !== dead.ind),
        },
      },
    };
    const r2 = spawnNear(after, zones, [here], r.out, NOON + 1000, createRng('s3'));
    expect(r2.gone.filter((g) => g.why === 'left').length).toBe(CREATURES.outPerPlayer);
    expect(r2.gone).toContainEqual({ id: deadId, why: 'died' });
    expect(r2.added.length).toBe(1);
  });

  it('is deterministic', () => {
    const pop = world();
    expect(spawnNear(pop, zones, [here, far], {}, NOON, createRng('d'))).toEqual(
      spawnNear(pop, zones, [here, far], {}, NOON, createRng('d')),
    );
  });

  it('day creatures sleep at night and pollinators the other way round; a zone time overrides the role', () => {
    const pop = world();
    const day = spawnNear(pop, zones, [here], {}, NOON, createRng('s')).out;
    const night = spawnNear(pop, zones, [here], {}, NOON + 12 * HOUR, createRng('s')).out;
    const modes = (o: Out, sp: string) =>
      Object.values(o)
        .filter((c) => c.species === sp)
        .map((c) => c.mode);
    expect(modes(day, 'puffhopper').every((m) => m === 'graze')).toBe(true);
    expect(modes(day, 'lampwing').every((m) => m === 'sleep')).toBe(true);
    expect(modes(night, 'puffhopper').every((m) => m === 'sleep')).toBe(true);
    expect(modes(night, 'lampwing').every((m) => m === 'graze')).toBe(true);
    const owl = SpawnZones.parse({ puffhopper: [{ x: 0, z: 0, r: 20, time: 'night' }] });
    const o = spawnNear(pop, owl, [here], {}, NOON + 12 * HOUR, createRng('o')).out;
    expect(Object.values(o).every((c) => c.mode === 'graze')).toBe(true);
  });

  it('underwater zones carry their altitude', () => {
    const reef = SpawnZones.parse({ puffhopper: [{ x: 0, z: 0, r: 20, alt: -3 }] });
    const o = spawnNear(world(), reef, [here], {}, NOON, createRng('r')).out;
    expect(Object.values(o).every((c) => c.motion.alt === -3)).toBe(true);
  });
});

describe('stepCreatures', () => {
  const pop = world();
  const start = spawnNear(pop, zones, [here], {}, NOON, createRng('s')).out;

  it('changes paths only when a pause is over; wanderers stay near their zone', () => {
    expect(stepCreatures(pop, start, [], zones, NOON + 1000, createRng('q')).changed).toEqual([]);
    let out = start;
    for (let t = NOON; t < NOON + 10 * 60_000; t += 2000) {
      out = stepCreatures(pop, out, [], zones, t, createRng(`w${t}`)).out;
      for (const c of Object.values(out)) {
        const zn = zones[c.species]?.[c.zone];
        if (!zn) throw new Error('zone');
        expect(Math.hypot(c.motion.tx - zn.x, c.motion.tz - zn.z)).toBeLessThanOrEqual(zn.r + 1e-6);
      }
    }
    expect(Object.values(out).some((c) => c.mode === 'wander')).toBe(true);
  });

  it('flees a player who comes close, away from them; not re-routed every tick while fleeing', () => {
    const entry = Object.entries(start).find(([, x]) => x.mode === 'graze');
    if (!entry) throw new Error('no grazer');
    const [id, c] = entry;
    const me: PlayerPos = { id: 'kip', x: c.motion.x + 2, z: c.motion.z };
    const r = stepCreatures(pop, start, [me], zones, NOON + 100, createRng('f'));
    const f = r.out[id];
    if (!f) throw new Error('gone');
    expect(r.changed).toContain(id);
    expect(f.mode).toBe('flee');
    expect(f.motion.tx).toBeLessThan(c.motion.x);
    const end = posAt(f.motion, f.motion.t1);
    expect(Math.hypot(end.x - me.x, end.z - me.z)).toBeCloseTo(
      2 + CREATURES.fleeDistM / CREATURES.fleeDashes,
      1,
    );
    expect(stepCreatures(pop, r.out, [me], zones, NOON + 200, createRng('f2')).changed).not.toContain(id);
  });

  it('flee is dash, freeze, scan: it freezes facing the player between dashes, then calms once out of reach', () => {
    const entry = Object.entries(start).find(([, x]) => x.mode === 'graze');
    if (!entry) throw new Error('no grazer');
    const [id, c] = entry;
    const me: PlayerPos = { id: 'kip', x: c.motion.x + 1, z: c.motion.z }; // two dashes (4 m each) to get past 6 m
    let out = start;
    const modes: string[] = [];
    const rng = createRng('dash');
    for (let t = NOON + 100; t < NOON + 20_000; t += 100) {
      const r = stepCreatures(pop, out, [me], zones, t, rng);
      out = r.out;
      const x = out[id]!;
      if (r.changed.includes(id)) modes.push(x.mode);
      if (x.mode === 'alert' && x.wary) {
        // frozen, facing the player
        const face = Math.atan2(me.x - x.motion.x, me.z - x.motion.z);
        expect(Math.abs(Math.sin(x.motion.rotY - face))).toBeLessThan(1e-6);
        expect(Math.cos(x.motion.rotY - face)).toBeGreaterThan(0);
      }
    }
    // dash, freeze, dash, freeze … until out of reach, then back to grazing
    expect(modes.slice(0, 4)).toEqual(['flee', 'alert', 'flee', 'alert']);
    const x = out[id]!;
    expect(Math.hypot(x.motion.x - me.x, x.motion.z - me.z)).toBeGreaterThan(CREATURES.fleeRadiusM);
    expect(['graze', 'wander', 'alert']).toContain(x.mode);
    expect(x.wary).toBeFalsy();
  });

  it('some quiet pauses are a watchful alert rather than graze', () => {
    let out = start;
    const seen = new Set<string>();
    const rng = createRng('watch');
    for (let t = NOON; t < NOON + 600_000; t += 1000) {
      out = stepCreatures(pop, out, [], zones, t, rng).out;
      for (const x of Object.values(out)) seen.add(x.mode);
    }
    expect(seen).toContain('alert');
    expect(seen).toContain('graze');
  });
});

describe('ids and the snapshot entry', () => {
  it('creature ids round-trip; junk is refused', () => {
    expect(parseCreatureId(creatureId('puffhopper', 42))).toEqual({ species: 'puffhopper', ind: 42 });
    expect(parseCreatureId('Puff:1')).toBeNull();
    expect(parseCreatureId('puffhopper:')).toBeNull();
    expect(parseCreatureId('puffhopper:1;drop')).toBeNull();
  });

  it('carries the DNA expressGenes needs, only when asked', () => {
    const pop = world();
    const out = spawnNear(pop, zones, [here], {}, NOON, createRng('s')).out;
    const entry = Object.entries(out)[0];
    if (!entry) throw new Error('none');
    const [id, c] = entry;
    const withDna = creatureState(pop, id, c, true);
    expect(Object.keys(withDna.dna ?? {})).toEqual(expect.arrayContaining(['seed', 'born', 'g']));
    expect('id' in (withDna.dna ?? {})).toBe(false);
    expect('dna' in creatureState(pop, id, c, false)).toBe(false);
  });
});

describe('the wire and the sim agree on creature modes', () => {
  it('shared/messages.ts CreatureState.mode is exactly src/sim/creatures.ts MODES', () => {
    expect([...CreatureState.shape.mode.options].sort()).toEqual([...MODES].sort());
  });
});

describe('stalking: how fast you come decides how close you get (PM decision, [DEFAULT])', () => {
  /** A hunter walks straight at one creature at `speed` m/s from 8 m, re-aiming each 100 ms, until inside the 2.5 m
   *  reach or 20 s pass. Returns whether it got there with the creature unalarmed, and how far away it first ran. */
  function approach(speed: number) {
    const pop = world();
    const first = spawnNear(pop, zones, [here], {}, NOON, createRng('stalk'));
    const [id, c0] = Object.entries(first.out)[0] ?? [];
    if (!id || !c0) throw new Error('nothing out');
    let out = { [id]: c0 };
    const start = posAt(c0.motion, NOON);
    const me: PlayerPos = { id: 'kip', x: start.x + 8, z: start.z, speed };
    const rng = createRng('stalk-step');
    let ranAt: number | null = null;
    for (let t = NOON + 100; t < NOON + 20_000; t += 100) {
      const c = out[id];
      if (!c) break;
      const pos = posAt(c.motion, t);
      const d = Math.hypot(pos.x - me.x, pos.z - me.z);
      if (d <= 2.5) return { reached: ranAt === null, ranAt };
      const stepM = Math.min(d, speed * 0.1);
      me.x += ((pos.x - me.x) / d) * stepM;
      me.z += ((pos.z - me.z) / d) * stepM;
      out = stepCreatures(pop, out, [me], zones, t, rng).out;
      if (ranAt === null && out[id]?.mode === 'flee') ranAt = d;
    }
    return { reached: false, ranAt };
  }

  it('a crouching hunter (~1.2 m/s) gets within reach without it running', () => {
    expect(approach(1.2)).toMatchObject({ reached: true, ranAt: null });
  });
  it('a walker scares it at about 3 m, a runner at about 6', () => {
    const walk = approach(2.6);
    expect(walk.reached).toBe(false);
    expect(walk.ranAt).toBeGreaterThan(2.5);
    expect(walk.ranAt).toBeLessThanOrEqual(3.3);
    const run = approach(6);
    expect(run.reached).toBe(false);
    expect(run.ranAt).toBeGreaterThan(5);
  });
  it('the bands: unknown speed is treated as running', () => {
    expect(fleeRadiusFor(0)).toBe(1.5);
    expect(fleeRadiusFor(2.6)).toBe(3);
    expect(fleeRadiusFor(6)).toBe(CREATURES.fleeRadiusM);
    expect(fleeRadiusFor(undefined)).toBe(CREATURES.fleeRadiusM);
  });
});

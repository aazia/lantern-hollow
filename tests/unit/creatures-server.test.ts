// Creatures and hunting on the server (survival.md §16.4), headless: arrive and creatures are out near you; walk up
// with the knife, hunt one, get its meat, eat it. Refusals, the retry, a restart, the hourly ecology, and the reef.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { makeTown, reply } from './harness.ts';
import { posAt } from '../../src/sim/creatures.ts';
import {
  CreatureFile,
  REEF_BIOMES,
  speciesFromCreature,
  zonesFromSpawns,
  roleOf,
} from '../../src/sim/species.ts';
import { CREATURE_FILES } from '../../server/creature-names.ts';
import SPAWNS from '../../content/world/spawns.json' with { type: 'json' };
import { HUNT_REACH_M } from '../../server/core/wildlife.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const HOUR = 3_600_000;
const FILES = CREATURE_FILES.map((f) => CreatureFile.parse(f));

function town(sql?: ReturnType<typeof makeTown>['sql']) {
  const t = makeTown({
    busy: {},
    script: async () => reply({ say: 'Evening.', intent: false }),
    ...(sql && { sql }),
  });
  const to = <T extends ServerMessage['type']>(playerId: string, type: T) =>
    t.sent.filter((s) => (s.to === playerId || s.to === null) && s.m.type === type).map((s) => s.m as Of<T>);
  let n = 0;
  const act = (playerId: string, action: Parameters<typeof t.core.act>[1]['action'], msgId?: string) => {
    const id = msgId ?? `act-${(n++).toString().padStart(4, '0')}`;
    t.core.act(playerId, { type: 'act', v: 1, msgId: id, seqAck: 0, action });
    return id;
  };
  const refused = (msgId: string) =>
    t.sent.map((s) => s.m).find((m): m is Of<'error'> => m.type === 'error' && m.replyTo === msgId)?.reason;
  /** A huntable creature out near this player right now (from their own snapshot), and where it is. */
  const prey = (playerId: string) => {
    const snap = to(playerId, 'snap')
      .filter((s) => s.creatures)
      .at(-1);
    const c = snap?.creatures?.find((x) => huntable(x.species));
    return c && { id: c.id, species: c.species, at: posAt(c.motion, t.clock.now()) };
  };
  const huntable = (sp: string) =>
    ['capcrab', 'gillfinch', 'mossback', 'puffhopper', 'thistlehound', 'whistlewhorl'].includes(sp);
  return { ...t, to, act, refused, prey };
}

describe('species from the creature files', () => {
  it('every land and reef creature maps onto a population species', () => {
    expect(FILES.length).toBeGreaterThanOrEqual(10);
    for (const f of FILES) {
      const d = speciesFromCreature(f, true);
      expect(d.population).toEqual(f.population);
      expect(d.foodSource).toBe(true);
      expect(d.dna?.parts?.length).toBe(f.parts.length);
    }
    expect(roleOf('seed eater')).toBe('grazer');
    expect(() => roleOf('dragon')).toThrow();
  });

  it("visuals' spawns.json gives every land species zones, none for the reef; it maps by biome", () => {
    const z = zonesFromSpawns(SPAWNS, FILES);
    for (const f of FILES) expect(Boolean(z[f.id]?.length)).toBe(!REEF_BIOMES.has(f.ecology.biome));
    const real = zonesFromSpawns(
      {
        zones: [
          { id: 'a', biome: 'riverbank', circle: { x: 1, z: 2, r: 5 } },
          { id: 'b', biome: 'cap gills', circle: { x: 3, z: 4, r: 6 }, alt: 4, time: 'day' },
          { id: 'c', biome: 'reef', world: 'reef', circle: { x: 0, z: 0, r: 9 } },
        ],
      },
      FILES,
    );
    expect(real.capcrab).toEqual([{ x: 1, z: 2, r: 5 }]);
    expect(real.gillfinch).toEqual([{ x: 3, z: 4, r: 6, alt: 4, time: 'day' }]);
    expect(real.petalfish).toBeUndefined();
  });
});

describe('creatures on the server', () => {
  it('arrive and creatures are out near you; walk up with the knife, hunt one, get meat, eat it', () => {
    const t = town();
    const scout = t.joinAt('Scout', { x: 0, z: 0 });
    const first = t.prey(scout);
    expect(first, 'something huntable is out near the river').toBeDefined();
    const snap = t
      .to(scout, 'snap')
      .filter((s) => s.creatures)
      .at(-1);
    expect(snap?.serverTime).toBe(t.clock.now());
    expect(snap?.creatures?.every((c) => c.dna)).toBe(true); // first sight: DNA comes along
    for (const c of snap?.creatures ?? []) {
      const p = posAt(c.motion, t.clock.now());
      expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(60);
    }

    // Kip arrives right by it, with Hank's knife.
    const kip = t.joinAt('Kip', { x: (first?.at.x ?? 0) + 1, z: first?.at.z ?? 0 });
    t.core.survival.give('hank', kip, 'knife');
    const hunt = t.act(kip, { type: 'hunt', creatureId: first?.id ?? '' });
    expect(t.refused(hunt)).toBeUndefined();
    const ev = t.to(kip, 'survival').find((m) => m.replyTo === hunt)?.events;
    expect(ev?.some((e) => e.kind === 'hunted')).toBe(true);
    expect(t.to(scout, 'gone').flatMap((g) => g.gone)).toContainEqual({ id: first?.id, why: 'hunted' });
    const bag = t.core.survival.get(kip).bag.items;
    const meat = bag.findIndex((s) => s.item.endsWith('-meat'));
    expect(meat).toBeGreaterThanOrEqual(0);

    const hungry = t.core.survival.get(kip);
    t.core.survival.save(kip, { ...hungry, needs: { ...hungry.needs, hunger: 30 } }, t.clock.now());
    const ate = t.act(kip, { type: 'eat', slot: meat });
    expect(t.refused(ate)).toBeUndefined();
    expect(t.core.survival.get(kip).needs.hunger).toBeGreaterThan(30);
  });

  it("refuses: it got away, too far, no knife; a retry doesn't hunt twice", () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 0, z: 0 });
    const c = t.prey(kip);
    expect(c).toBeDefined();
    expect(t.refused(t.act(kip, { type: 'hunt', creatureId: 'gillfinch:999999' }))).toBe('it got away');
    expect(t.refused(t.act(kip, { type: 'hunt', creatureId: c?.id ?? '' }))).toMatch(/too far|no knife/);

    const mo = t.joinAt('Mo', { x: (c?.at.x ?? 0) + HUNT_REACH_M / 2, z: c?.at.z ?? 0 });
    expect(t.refused(t.act(mo, { type: 'hunt', creatureId: c?.id ?? '' }))).toBe('no knife');
    t.core.survival.give('hank', mo, 'knife');
    const id = t.act(mo, { type: 'hunt', creatureId: c?.id ?? '' }, 'hunt-once');
    expect(t.refused(id)).toBeUndefined();
    const meat = () => t.core.survival.get(mo).bag.items.filter((s) => s.item.endsWith('-meat')).length;
    const had = meat();
    const count = () => t.core.wildlife.population.species[c?.species ?? '']?.count;
    const left = count();
    t.act(mo, { type: 'hunt', creatureId: c?.id ?? '' }, 'hunt-once'); // the same message again
    expect(meat()).toBe(had);
    expect(count()).toBe(left);
  });

  it('the population survives a restart; the ecology steps hourly and catches up after a gap', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 0, z: 0 });
    const c = t.prey(kip);
    const mo = t.joinAt('Mo', { x: c?.at.x ?? 0, z: c?.at.z ?? 0 });
    t.core.survival.give('hank', mo, 'knife');
    t.act(mo, { type: 'hunt', creatureId: c?.id ?? '' });
    const before = JSON.stringify(t.core.wildlife.population.species);

    const again = town(t.sql); // a new Durable Object over the same storage
    expect(JSON.stringify(again.core.wildlife.population.species)).toBe(before);
    expect(again.core.wildlife.outCount()).toBe(0); // positions are ephemeral, rebuilt as players come

    const at = again.core.wildlife.population.now;
    again.clock.set(t.clock.now() + 30 * 60_000);
    expect(again.core.wildlife.ecology()).toBe(false);
    again.clock.set(t.clock.now() + 3 * 24 * HOUR);
    expect(again.core.wildlife.ecology()).toBe(true);
    expect(again.core.wildlife.population.now).toBeGreaterThan(at + 2 * 24 * HOUR);
  });

  it('reef creatures never come out on land; snapshots carry no private data', () => {
    const t = town();
    for (const [i, z] of [-100, -40, 20, 80].entries()) t.joinAt(`P${i}`, { x: 0, z });
    const species = new Set(
      t.sent.flatMap((s) => (s.m.type === 'snap' ? (s.m.creatures ?? []) : [])).map((c) => c.species),
    );
    expect(species.size).toBeGreaterThan(0);
    for (const f of FILES) if (REEF_BIOMES.has(f.ecology.biome)) expect(species.has(f.id)).toBe(false);
    const snap = t.sent.find((s) => s.m.type === 'snap' && s.m.creatures)?.m;
    expect(JSON.stringify(snap)).not.toMatch(/@test|email|inventory|hunger|bond/i);
  });
});

describe('light selection (§16.4): what settlers hunt gets rarer', () => {
  it('hunting ember-crested gillfinches makes that form rarer than in an unhunted hollow, over 8 weeks', async () => {
    const { addSpecies, createState, enableDna, step, takeIndividual } =
      await import('../../src/sim/population.ts');
    const { parseGeneRules, shownFormId } = await import('../../src/sim/dna.ts');
    const { createRng } = await import('../../src/sim/rng.ts');
    const { plantsFor } = await import('../../src/sim/species.ts');
    const GENES = parseGeneRules(
      (await import('../../content/rules/genes.json', { with: { type: 'json' } })).default,
    );
    const finch = FILES.find((f) => f.id === 'gillfinch');
    if (!finch) throw new Error('no gillfinch');
    const def = speciesFromCreature(finch, true);
    const forms = def.dna?.forms ?? [];
    const ember = forms.findIndex((f) => f.id === 'ember-crested') + 1;
    const DAY = 24 * HOUR;
    /** The share of the flock's form-gene copies that are ember-crested. */
    const freq = (s: ReturnType<typeof createState>) => {
      const list = s.dna?.individuals.gillfinch ?? [];
      return (
        list.reduce((n, i) => n + (i.fm ?? []).filter((k) => k === ember).length, 0) /
        Math.max(1, 2 * list.length)
      );
    };
    // The finches alone, with their food (no predators to muddy it), from the same founders either way.
    const run = (seed: string, hunt: boolean) => {
      let s = enableDna(addSpecies(createState(Date.UTC(2026, 11, 1), plantsFor([finch])), def), seed);
      const rng = createRng(seed);
      s = step(s, 1, rng, { genes: GENES });
      for (let day = 0; day < 56; day++) {
        if (hunt)
          for (let k = 0; k < 2; k++) {
            const prey = (s.dna?.individuals.gillfinch ?? []).find(
              (i) => shownFormId(i, forms) === 'ember-crested',
            );
            if (!prey) break;
            const r = takeIndividual(s, 'gillfinch', prey.id, s.now, GENES);
            if (r.taken) s = r.state;
          }
        s = step(s, DAY, rng, { genes: GENES });
      }
      return freq(s);
    };
    const seeds = ['a', 'b', 'c', 'd', 'e', 'f'];
    const mean = (hunt: boolean) => seeds.reduce((n, sd) => n + run(sd, hunt), 0) / seeds.length;
    const wild = mean(false);
    const hunted = mean(true);
    expect(wild).toBeGreaterThan(0); // still around when nobody hunts it
    expect(hunted).toBeLessThan(wild);
  });
});

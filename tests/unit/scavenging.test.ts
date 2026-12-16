// Skills, scavenging and gathering (src/sim/skills/; living-npcs.md §14.5e).
import { describe, it, expect } from 'vitest';
import { SURVIVAL } from '../../src/sim/config.ts';
import { createRng } from '../../src/sim/rng.ts';
import { gather } from '../../src/sim/skills/gathering.ts';
import {
  newWorldDrops,
  ScavengingData,
  search,
  tierWeights,
  type Rarity,
  type SearchInput,
  type WorldDrops,
} from '../../src/sim/skills/scavenging.ts';
import { gain, level, levelFromXp, practise, xpFor } from '../../src/sim/skills/skills.ts';
import { DAY, DEFS, HOUR, LITTER, NODES, spot, T0 } from './fixtures/survival.ts';

describe('skills', () => {
  it('levels follow the curve and get steeper', () => {
    expect(levelFromXp(0)).toBe(0);
    expect(levelFromXp(xpFor(10))).toBe(10);
    expect(levelFromXp(xpFor(10) - 1)).toBe(9);
    expect(levelFromXp(1e9)).toBe(100);
    expect(xpFor(51) - xpFor(50)).toBeGreaterThan(xpFor(11) - xpFor(10));
  });

  it('level-ups are reported, and practice records the peak', () => {
    const r = practise(undefined, xpFor(3), T0);
    expect(r).toMatchObject({ level: 3, levelUp: true, skill: { peak: 3, last: T0 } });
    expect(practise(r.skill, 1, T0).levelUp).toBe(false);
  });

  it('decays slowly after a week without practice, never below half the peak; practice keeps the decay', () => {
    const s = practise(undefined, xpFor(40), T0).skill;
    expect(level(s, T0 + 7 * DAY)).toBe(40);
    expect(level(s, T0 + 17 * DAY)).toBe(35);
    expect(level(s, T0 + 400 * DAY)).toBe(20);
    const back = practise(s, 0, T0 + 17 * DAY);
    expect(back.level).toBe(35);
    expect(back.skill.peak).toBe(40);
    expect(level(back.skill, T0 + 18 * DAY)).toBe(35);
  });

  it('gain updates one skill in a record', () => {
    const r = gain({}, 'scavenging', xpFor(2), T0);
    expect(level(r.skills.scavenging, T0)).toBe(2);
    expect(r.skills.gardening).toBeUndefined();
  });
});

const base = (o: Partial<SearchInput> = {}): SearchInput => ({
  spot: spot('cap-1'),
  table: LITTER,
  now: T0,
  scavenging: 0,
  gardening: 0,
  refills: {},
  world: newWorldDrops(T0),
  defs: DEFS,
  rng: createRng('s'),
  ...o,
});

/** Many searches (fresh spot each time, no world caps reached): the share of each tier and of seeds. */
function shares(o: Partial<SearchInput>, n = 20_000) {
  const rng = createRng(`shares:${JSON.stringify(o)}`);
  const tiers: Partial<Record<Rarity, number>> = {};
  let seeds = 0;
  let items = 0;
  for (let i = 0; i < n; i++) {
    const r = search(base({ ...o, rng, world: { day: '', counts: {} }, now: T0 }));
    for (const t of r.tiers) tiers[t] = (tiers[t] ?? 0) + 1;
    for (const f of r.found) if (DEFS.get(f.item)?.kind === 'seed') seeds++;
    items += r.tiers.length;
  }
  return { tiers, seeds: seeds / items, perSearch: items / n, items };
}

describe('scavenging', () => {
  it('the content schema checks that every spot has a table', () => {
    expect(
      ScavengingData.safeParse({ tables: [], spots: [{ id: 'a', kind: 'riverbank', table: 'x' }] }).success,
    ).toBe(false);
  });

  it('tier odds: 70/22/6/1.8/0.2 at level 0, the rarer tiers weigh ×3 at level 100 (≈1.9× their share)', () => {
    const w0 = tierWeights(0);
    expect(w0.rare).toBeCloseTo(0.06);
    expect(tierWeights(100).rare / w0.rare).toBeCloseTo(3);
    expect(tierWeights(100).common).toBe(w0.common);
    // The world caps are lifted in shares() (a fresh day each search), so this is the raw roll.
    const lo = shares({ scavenging: 0 });
    const hi = shares({ scavenging: 100 });
    expect((lo.tiers.rare ?? 0) / lo.items).toBeGreaterThan(0.045);
    expect((lo.tiers.rare ?? 0) / lo.items).toBeLessThan(0.075);
    expect((hi.tiers.rare ?? 0) / hi.items).toBeGreaterThan(1.7 * ((lo.tiers.rare ?? 0) / lo.items));
  });

  it('more items per search with level: 1, +1 every 25 levels', () => {
    expect(shares({ scavenging: 0 }, 200).perSearch).toBe(1);
    expect(shares({ scavenging: 50 }, 200).perSearch).toBe(3);
  });

  it('a gardener finds more seeds and mushrooms', () => {
    expect(shares({ gardening: 100 }).seeds).toBeGreaterThan(shares({ gardening: 0 }).seeds * 1.3);
  });

  it("entries above the town's rarity tier never drop", () => {
    const found = (townTier: number) => {
      const rng = createRng('town');
      for (let i = 0; i < 5000; i++)
        if (
          search(base({ rng, townTier, world: { day: '', counts: {} } })).found.some(
            (f) => f.item === 'bittercap',
          )
        )
          return true;
      return false;
    };
    expect(found(0)).toBe(false);
    expect(found(2)).toBe(true);
  });

  it('a searched spot is empty until it refills (6 h ± 25%), and searching gives XP', () => {
    const r = search(base());
    expect(r.found.length).toBe(1);
    expect(r.xp).toBeGreaterThanOrEqual(SURVIVAL.scavenging.xp.search);
    const at = r.refills['cap-1'] ?? 0;
    expect(at - T0).toBeGreaterThanOrEqual(4.5 * HOUR);
    expect(at - T0).toBeLessThanOrEqual(7.5 * HOUR);
    expect(search(base({ refills: r.refills, now: at - 1 })).reason).toBe('empty');
    expect(search(base({ refills: r.refills, now: at })).reason).toBeUndefined();
    // a spot's own respawn time
    const log = search(base({ spot: spot('log-1') }));
    expect((log.refills['log-1'] ?? 0) - T0).toBeGreaterThanOrEqual(9 * HOUR);
  });

  it('daily world caps hold across many searchers, capped tiers fall to the next tier down, and reset at NY midnight', () => {
    let world: WorldDrops = newWorldDrops(T0);
    const rng = createRng('caps');
    const got: Partial<Record<Rarity, number>> = {};
    // 2,000 level-100 searches on one day (fresh spots): far more than the caps allow
    for (let i = 0; i < 2000; i++) {
      const r = search(base({ rng, world, scavenging: 100, gardening: 100, now: T0 + i }));
      world = r.world;
      r.found.forEach((f, k) => {
        const t = r.tiers[k] as Rarity;
        got[t] = (got[t] ?? 0) + f.qty;
      });
    }
    expect(got.rare).toBe(SURVIVAL.scavenging.dailyCap.rare);
    expect(got.very_rare).toBe(SURVIVAL.scavenging.dailyCap.very_rare);
    expect(got.legendary).toBe(SURVIVAL.scavenging.dailyCap.legendary);
    expect(got.uncommon ?? 0).toBeGreaterThan(1000);
    // T0 is 03:00 in New York: 21 hours later is the next day there
    const next = search(base({ world, now: T0 + 21 * HOUR }));
    expect(next.world.day).not.toBe(world.day);
    expect(next.world.counts.rare ?? 0).toBeLessThanOrEqual(1);
  });

  it('is deterministic', () => {
    expect(search(base({ rng: createRng('d'), scavenging: 60 }))).toEqual(
      search(base({ rng: createRng('d'), scavenging: 60 })),
    );
  });
});

describe('gathering', () => {
  const patch = NODES[0] as (typeof NODES)[number];
  const bush = NODES[1] as (typeof NODES)[number];
  it('gives its item, then regrows after 12 h', () => {
    const w = newWorldDrops(T0);
    const r = gather(patch, {}, w, DEFS, T0);
    expect(r.found).toEqual([{ item: 'glowcap', qty: 2, madeAt: T0 }]);
    expect(r.xp).toBe(SURVIVAL.gathering.xp);
    expect(gather(patch, r.refills, r.world, DEFS, T0 + 11 * HOUR).reason).toBe('empty');
    expect(gather(patch, r.refills, r.world, DEFS, T0 + 12 * HOUR).found.length).toBe(1);
  });

  it("a rare item counts against the day's world limit", () => {
    let w = newWorldDrops(T0);
    let refills = {};
    let n = 0;
    for (let h = 0; h <= 20; h++) {
      const r = gather(bush, refills, w, DEFS, T0 + h * HOUR);
      ({ refills, world: w } = r);
      n += r.found.length;
      if (h === 20) expect(r.reason).toBe('limit reached');
    }
    expect(n).toBe(SURVIVAL.scavenging.dailyCap.rare);
    expect(gather(bush, refills, { day: w.day, counts: { rare: 20 } }, DEFS, T0 + DAY).found.length).toBe(1);
  });
});

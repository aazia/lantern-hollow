// The mycelium (docs/design/drafts/mycelium.md; Azia, v1): links between patches, caps per patch, over-picking
// stress travelling along the links, and flushes that spread one link at a time. Pure, seeded, timestamp-based.
import { describe, expect, it } from 'vitest';
import items from '../../content/items.json' with { type: 'json' };
import fungiFile from '../../content/rules/fungi.json' with { type: 'json' };
import hankFile from '../../content/cast/mushrooms/hank.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import { buildLinks, DEFAULT_NETWORK, HankFungiLines, hankExtra, type Fungi } from '../../src/sim/fungi.ts';
import {
  capsNow,
  creatureFell,
  daysWord,
  flushAt,
  maxCaps,
  noMycelium,
  noteDue,
  overpickDue,
  placeWord,
  recordStrip,
  seasonFlushes,
  spotState,
  startFlush,
  stressLevel,
  strip,
  takeCap,
  tidy,
  type Mycelium,
} from '../../src/sim/mycelium.ts';
import {
  apply,
  newPlayer,
  newWorld,
  parseSurvivalContent,
  type PlayerSurvival,
} from '../../src/sim/survival.ts';
import type { Refills } from '../../src/sim/skills/scavenging.ts';
import { createRng } from '../../src/sim/rng.ts';

const H = 3_600_000;
const DAY = 24 * H;
const T = Date.UTC(2026, 6, 10, 16, 0); // 10 July, noon in New York
const clone = <X>(x: X): X => JSON.parse(JSON.stringify(x)) as X;

/** A line of pockmark patches 20 m apart (each links only to its neighbours at 35 m), plus two hushcaps. */
function grove(extra: Record<string, unknown> = {}) {
  const f = clone(fungiFile) as unknown as { spots: unknown[]; network?: unknown };
  f.spots = [
    ...[0, 1, 2, 3, 4, 5].map((i) => ({
      id: `pm-${i}`,
      species: 'pockmark',
      place: 'cap-litter',
      at: { x: i * 20, z: 0 },
    })),
    { id: 'hc-a', species: 'hushcap', place: 'giants', at: { x: 0, z: 100 } },
    { id: 'hc-b', species: 'hushcap', place: 'giants', at: { x: 10, z: 100 } },
    { id: 'pm-unplaced', species: 'pockmark', place: 'cap-litter' },
  ];
  Object.assign(f, extra);
  const r = parseSurvivalContent(items, scavenging, harvests, f);
  if (!r.content) throw new Error(r.errors.join('\n'));
  return r.content;
}
const C = grove();
const FG: Fungi = C.fungi!;
const PM = FG.species.get('pockmark')!; // cluster.max 3, regrowH 24

describe('links', () => {
  it('same species, nearest within reach, symmetric; unplaced spots have none', () => {
    expect(FG.links.get('pm-0')).toEqual(['pm-1']);
    expect(FG.links.get('pm-2')).toEqual(['pm-1', 'pm-3']);
    expect(FG.links.get('hc-a')).toEqual(['hc-b']);
    expect(FG.links.get('pm-unplaced')).toBeUndefined();
    for (const [a, bs] of FG.links) for (const b of bs) expect(FG.links.get(b)).toContain(a);
  });

  it('at most maxLinks each; hand fixes add and cut', () => {
    const spots = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
      id: `s${i}`,
      species: 'pockmark',
      place: 'cap-litter' as const,
      at: { world: 'land' as const, x: i, z: 0 },
    }));
    const net = { ...DEFAULT_NETWORK, maxLinks: 2 };
    expect(buildLinks(spots, net).get('s0')).toEqual(['s1', 's2']);
    const fixed = grove({
      network: { ...DEFAULT_NETWORK, links: { add: [['pm-0', 'pm-5']], cut: [['pm-0', 'pm-1']] } },
    });
    expect(fixed.fungi!.links.get('pm-0')).toEqual(['pm-5']);
    expect(fixed.fungi!.links.get('pm-1')).toEqual(['pm-2']);
  });

  it('a hand fix must join two spots of one species', () => {
    const f = clone(fungiFile) as unknown as Record<string, unknown>;
    f.network = {
      ...DEFAULT_NETWORK,
      links: { add: [[(f.spots as { id: string }[])[0]!.id, 'nope']], cut: [] },
    };
    expect(parseSurvivalContent(items, scavenging, harvests, f).errors).toEqual([
      expect.stringContaining('no such spot'),
    ]);
  });
});

describe('caps per patch', () => {
  it('a full patch holds cluster.max; picking takes one; caps grow back one at a time', () => {
    expect(capsNow(undefined, FG, PM, 'pm-0', {}, T)).toBe(3);
    const a = takeCap(undefined, FG, PM, 'pm-0', {}, T);
    if ('error' in a) throw new Error();
    expect(a.bare).toBe(false);
    const m = a.mycelium;
    const refills = a.refills;
    expect(capsNow(m, FG, PM, 'pm-0', refills, T)).toBe(2);
    expect(capsNow(m, FG, PM, 'pm-0', refills, T + 8 * H)).toBe(3); // 24 h / 3 caps
    expect(capsNow(m, FG, PM, 'pm-0', refills, T + 7 * H)).toBe(2);
  });

  it('picked bare: nothing until it regrows, and the network feels it', () => {
    let m: Mycelium | undefined;
    let refills: Refills = {};
    for (let i = 0; i < 3; i++) {
      const r = takeCap(m, FG, PM, 'pm-2', refills, T);
      if ('error' in r) throw new Error(r.error);
      expect(r.bare).toBe(i === 2);
      m = r.mycelium;
      refills = r.refills;
    }
    expect(takeCap(m, FG, PM, 'pm-2', refills, T)).toEqual({ error: 'empty' });
    expect(stressLevel(m, 'pm-2', T)).toBe(1);
    expect(stressLevel(m, 'pm-1', T)).toBe(0.5);
    expect(stressLevel(m, 'pm-0', T)).toBe(0.25);
    expect(stressLevel(m, 'pm-5', T)).toBe(0); // three hops away
    expect(stressLevel(m, 'hc-a', T)).toBe(0); // another species
    // Slower than a calm patch's 24 h, and back full after.
    const back = refills['pm-2']!;
    expect(back - T).toBeGreaterThan(24 * H);
    expect(capsNow(m, FG, PM, 'pm-2', refills, back)).toBe(maxCaps(m, FG, PM, 'pm-2', back));
  });

  it('stress stacks to a limit, lowers caps and slows regrowth, and lifts after its hours', () => {
    let m = noMycelium();
    for (let i = 0; i < 6; i++) m = strip(m, FG, 'pm-2', T);
    expect(stressLevel(m, 'pm-2', T)).toBe(3);
    expect(maxCaps(m, FG, PM, 'pm-2', T)).toBe(2); // 3 × 0.5, rounded, at full stress
    expect(maxCaps(m, FG, PM, 'pm-5', T)).toBe(3);
    expect(spotState(m, FG, 'pm-2', T)).toEqual({ stressed: 3 });
    expect(spotState(m, FG, 'pm-1', T).stressed).toBeGreaterThanOrEqual(1);
    const after = T + DEFAULT_NETWORK.stress.hours * H;
    expect(stressLevel(m, 'pm-2', after)).toBe(0);
    expect(tidy(m, FG, after)!.stress).toEqual({});
  });
});

describe('flushes', () => {
  it('spread one link per hopH, carry extra caps, and end after maxHops', () => {
    const m = startFlush(undefined, FG, 'pm-0', T, 'creature')!;
    expect(flushAt(m, FG, 'pm-0', T)).toBeDefined();
    expect(flushAt(m, FG, 'pm-1', T)).toBeUndefined();
    expect(flushAt(m, FG, 'pm-1', T + 12 * H)).toBeDefined();
    expect(flushAt(m, FG, 'pm-3', T + 36 * H)).toBeDefined();
    expect(flushAt(m, FG, 'pm-5', T + 60 * H)).toBeUndefined(); // 5 hops: past maxHops 4
    expect(flushAt(m, FG, 'pm-0', T + 60 * H)).toBeUndefined(); // over
    expect(maxCaps(m, FG, PM, 'pm-0', T)).toBe(3 + DEFAULT_NETWORK.flush.extraCaps);
    expect(spotState(m, FG, 'pm-0', T)).toEqual({ flush: true });
  });

  it('limits: one per species at a time, the cooldown, never from a stressed patch', () => {
    const m = startFlush(undefined, FG, 'pm-0', T, 'creature')!;
    expect(startFlush(m, FG, 'pm-4', T + H, 'creature')).toBeNull();
    expect(startFlush(m, FG, 'hc-a', T + H, 'creature')).not.toBeNull(); // another species
    expect(startFlush(m, FG, 'pm-4', T + 61 * H, 'creature')).toBeNull(); // over, but cooling down
    expect(startFlush(m, FG, 'pm-4', T + 72 * H, 'creature')).not.toBeNull();
    expect(startFlush(strip(noMycelium(), FG, 'pm-4', T), FG, 'pm-4', T, 'creature')).toBeNull();
    expect(startFlush(undefined, FG, 'pm-unplaced', T, 'creature')).toBeNull();
  });

  it('the hollow-wide limit', () => {
    const one = grove({
      network: { ...DEFAULT_NETWORK, flush: { ...DEFAULT_NETWORK.flush, hollowMax: 1 } },
    }).fungi!;
    const m = startFlush(undefined, one, 'pm-0', T, 'creature')!;
    expect(startFlush(m, one, 'hc-a', T, 'creature')).toBeNull();
  });

  it('a creature that fell near an in-season patch starts one there; far away, nothing', () => {
    expect(creatureFell(undefined, FG, { x: 41, z: 3 }, T)?.flushes[0]).toMatchObject({
      origin: 'pm-2',
      cause: 'creature',
    });
    expect(creatureFell(undefined, FG, { x: 500, z: 500 }, T)).toBeUndefined();
    // Hushcap's season is October–February: not in July.
    expect(creatureFell(undefined, FG, { x: 0, z: 100 }, T)).toBeUndefined();
  });

  it('a season opening starts one, at a seeded patch, once a season; year-round species never', () => {
    const oct1 = Date.UTC(2026, 9, 1, 16, 0);
    const m = seasonFlushes(undefined, FG, oct1)!;
    const hush = m.flushes.find((f) => f.species === 'hushcap')!;
    expect(['hc-a', 'hc-b']).toContain(hush.origin);
    expect(m.seasons.hushcap).toBe('2026-10');
    expect(m.flushes.some((f) => f.species === 'pockmark')).toBe(false);
    expect(seasonFlushes(undefined, FG, oct1)).toEqual(m); // deterministic
    expect(seasonFlushes(m, FG, oct1 + 4 * DAY)).toEqual(m); // once a season
    expect(seasonFlushes(undefined, FG, Date.UTC(2026, 9, 5, 16, 0))).toBeUndefined(); // past seasonDays
  });
});

describe('Hank notices', () => {
  it('a strip is remembered a day; his remark once a day, plainer from the third; the talk note once a day', () => {
    let k = recordStrip(undefined, T);
    expect(overpickDue(k, T)).toBe('last');
    expect(noteDue(k, T)).toBe(true);
    k = recordStrip(recordStrip(k, T + H), T + 2 * H);
    expect(overpickDue(k, T + 2 * H)).toBe('again');
    expect(overpickDue({ ...k, toldAt: T + 2 * H }, T + 3 * H)).toBeNull();
    expect(noteDue({ ...k, notedAt: T }, T + 3 * H)).toBe(false);
    expect(overpickDue(k, T + 3 * DAY)).toBeNull();
  });

  it('his lines: the right bank, placeholders filled, place names read after "by"', () => {
    const lines = HankFungiLines.parse(hankFile);
    expect(lines.overpick.again).toContain(hankExtra(lines, 'again', 0));
    const flush = hankExtra(lines, 'flush', 0, { place: 'the river', days: 'two days back' });
    expect(flush).not.toMatch(/[{}]/);
    expect(flush).toContain('by the river two days back');
    expect(placeWord({ x: 0, z: 0 }, [{ name: 'The reef (dive here)', x: 1, z: 1 }])).toBe('the reef');
    expect(placeWord({ x: 0, z: 0 }, [{ name: 'Palm Court', x: 1, z: 1 }])).toBe('Palm Court');
    expect([0, DAY, 2 * DAY, 5 * DAY].map(daysWord)).toEqual([
      'today',
      'yesterday',
      'two days back',
      'three days back',
    ]);
  });

  it('flush lines must carry both placeholders', () => {
    const lines = clone(hankFile) as { flush: string[] };
    lines.flush = ['A flush by {place}.'];
    expect(HankFungiLines.safeParse(lines).success).toBe(false);
  });
});

describe('in the survival rules', () => {
  it('picking takes one cap per pick, and the third leaves the patch bare and the picker remembered', () => {
    let p: PlayerSurvival = newPlayer();
    let w = newWorld(T);
    const kinds: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = apply(
        p,
        w,
        { type: 'pick', spotId: 'pm-0' },
        { now: T, rng: createRng(`p${i}`), content: C },
      );
      if ('error' in r) throw new Error(r.error);
      p = r.player;
      w = r.world;
      kinds.push(...r.events.map((e) => e.kind));
    }
    expect(kinds.filter((k) => k === 'bare')).toHaveLength(1);
    expect(p.fungi?.stripped).toEqual([T]);
    expect(stressLevel(w.mycelium, 'pm-1', T)).toBe(0.5);
  });

  it('an old world without a network loads as a quiet one', () => {
    const w = { ...newWorld(T) };
    delete (w as { mycelium?: unknown }).mycelium;
    expect(
      apply(newPlayer(), w, { type: 'pick', spotId: 'pm-0' }, { now: T, rng: createRng('x'), content: C }),
    ).not.toHaveProperty('error');
  });
});

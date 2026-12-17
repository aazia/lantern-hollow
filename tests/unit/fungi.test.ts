// Mushrooms as data (src/sim/fungi.ts, content/rules/fungi.json; docs/design/drafts/mushrooms.md): the real data
// loads, a new species is data only, bad data is caught, seasons and times, the adult gate, the knife, the bluewart,
// and what a settler knows (Hank names it, eating gives a hunch, a faint hunch survives final death).
import { describe, expect, it } from 'vitest';
import items from '../../content/items.json' with { type: 'json' };
import deals from '../../content/rules/deals.json' with { type: 'json' };
import fungiFile from '../../content/rules/fungi.json' with { type: 'json' };
import hankFile from '../../content/cast/mushrooms/hank.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import type { ItemStack } from '../../shared/items.ts';
import { parseDealRules } from '../../src/sim/deals.ts';
import {
  afterEating,
  checkHankLines,
  finalDeath,
  HankFungiLines,
  hankLine,
  inventoryLabels,
  spotsFor,
  unnamedItems,
  hankNames,
  labelFor,
  monthNY,
  noKnowledge,
  showing,
  type FungusDef,
} from '../../src/sim/fungi.ts';
import { catchUp, eat } from '../../src/sim/needs.ts';
import { createRng } from '../../src/sim/rng.ts';
import {
  apply,
  newPlayer,
  newWorld,
  parseSurvivalContent,
  type ApplyResult,
  type PlayerSurvival,
  type SurvivalContent,
} from '../../src/sim/survival.ts';

const H = 3_600_000;
// New York times (EDT = UTC−4 in summer and October, EST = UTC−5 in December).
const JULY_NIGHT = Date.UTC(2026, 6, 10, 3, 0); // 9 July, 23:00
const JULY_DAY = Date.UTC(2026, 6, 10, 16, 0); // 10 July, 12:00
const OCT_DAY = Date.UTC(2026, 9, 15, 16, 0); // 15 October, 12:00
const DEC_DAY = Date.UTC(2026, 11, 16, 17, 0); // 16 December, 12:00
const DEC_NIGHT = Date.UTC(2026, 11, 17, 4, 0); // 16 December, 23:00

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function load(fungi: unknown = fungiFile, its: unknown = items, scav: unknown = scavenging) {
  return parseSurvivalContent(its, scav, harvests, fungi);
}
const loaded = load();
if (!loaded.content) throw new Error(loaded.errors.join('\n'));
const C: SurvivalContent = loaded.content;
const F = C.fungi!;
const sp = (id: string): FungusDef => {
  const f = F.species.get(id);
  if (!f) throw new Error(`no species ${id}`);
  return f;
};
const spotOf = (species: string) => F.spots.find((s) => s.species === species)!.id;

function ok(r: ApplyResult) {
  if ('error' in r) throw new Error(r.error);
  return r;
}
const withBag = (stacks: ItemStack[], p: PlayerSurvival = newPlayer()): PlayerSurvival => ({
  ...p,
  bag: { ...p.bag, items: stacks },
});
const pick = (spotId: string, now: number, opts: { p?: PlayerSurvival; adult?: boolean } = {}) =>
  apply(
    opts.p ?? newPlayer(),
    newWorld(now),
    { type: 'pick', spotId },
    {
      now,
      rng: createRng('pick'),
      content: C,
      adult: opts.adult,
    },
  );

describe('the real mushroom data', () => {
  it('loads with the items, and every species has an unknown name and a Hank gate', () => {
    expect(loaded.errors).toEqual([]);
    expect(F.species.size).toBeGreaterThanOrEqual(28);
    for (const f of F.species.values()) {
      expect(C.defs.get(f.item), f.id).toBeDefined();
      expect(f.unknown.length).toBeGreaterThan(3);
    }
  });

  it('has the guide’s answers: the melting hat is cut, the gourd stays, Hank gates the rares', () => {
    expect(F.species.has('melting-hat')).toBe(false);
    expect(F.species.has('slumphat')).toBe(false);
    expect(sp('thinking-gourd').hank.minFriendship).toBe(40);
    expect(sp('lacepipe').hank.minFriendship).toBe(15);
    expect(sp('pockmark').hank.minFriendship).toBe(0);
  });

  it('keeps lookalikes paired both ways', () => {
    expect(sp('bluewart').lookalike).toBe('speckled-sweetcap');
    expect(sp('speckled-sweetcap').lookalike).toBe('bluewart');
    expect(sp('hushcap').lookalike).toBe('pockmark');
  });

  it('has something to pick in every month', () => {
    for (let m = 1; m <= 12; m++) {
      const n = [...F.species.values()].filter((f) => f.months.includes(m)).length;
      expect(n, `month ${m}`).toBeGreaterThanOrEqual(8);
    }
  });

  it('marks the dream mushrooms adult and keeps them out of trade', () => {
    for (const id of ['lacepipe', 'veil-lace']) {
      expect(sp(id).adult).toBe(true);
      const d = C.defs.get(id)!;
      expect(d.tradable).toBe(false);
      expect(d.tags).toContain('adult');
      expect(d.food).toBeUndefined();
    }
  });

  it('carries the trip effects with a gentle young version', () => {
    expect(sp('hushcap').effect).toEqual({ adult: 'hush', young: 'sleepy' });
    expect(sp('thinking-gourd').effect).toEqual({ adult: 'gourd', young: 'stomach' });
  });

  it('agrees with the deal rules (Bernardo won’t buy bluewart)', () => {
    const r = parseDealRules(deals, C.defs);
    expect(r.errors).toEqual([]);
    expect(r.rules?.npcs.bernardo?.wants.bluewart).toBe(0);
  });
});

describe('adding a species is data only', () => {
  it('a new species and its item load and can be picked, with no code', () => {
    const f = clone(fungiFile) as { species: unknown[]; spots: unknown[] };
    const its = clone(items) as unknown[];
    its.push({
      id: 'test-puffball',
      name: 'Test puffball',
      description: 'A round white test mushroom.',
      kind: 'food',
      rarity: 'common',
      stack: 20,
      tags: ['mushroom'],
      food: { hunger: 9 },
    });
    f.species.push({
      id: 'test-puffball',
      item: 'test-puffball',
      unknown: 'a round white mushroom',
      places: ['meadow'],
      substrate: 'ground',
      rarity: 'common',
      cluster: { min: 1, max: 4, spacingM: 0.5 },
      months: [12],
      standsH: 48,
      regrowH: 24,
      hank: { minFriendship: 0 },
    });
    f.spots.push({ id: 'test-puffball-1', species: 'test-puffball', place: 'meadow' });
    const r = load(f, its);
    expect(r.errors).toEqual([]);
    const got = ok(
      apply(
        newPlayer(),
        newWorld(DEC_DAY),
        { type: 'pick', spotId: 'test-puffball-1' },
        {
          now: DEC_DAY,
          rng: createRng('x'),
          content: r.content!,
        },
      ),
    );
    expect(got.player.bag.items).toMatchObject([{ item: 'test-puffball', qty: 1 }]);
  });
});

describe('bad mushroom data is caught', () => {
  const mutate = (
    fn: (f: { species: Record<string, unknown>[]; spots: Record<string, unknown>[] }) => void,
  ) => {
    const f = clone(fungiFile) as { species: Record<string, unknown>[]; spots: Record<string, unknown>[] };
    fn(f);
    return load(f).errors.join('\n');
  };
  const at = (f: { species: Record<string, unknown>[] }, id: string) => f.species.find((s) => s.id === id)!;

  it('a missing item', () => {
    expect(mutate((f) => (at(f, 'pockmark').item = 'no-such-thing'))).toMatch(/no item "no-such-thing"/);
  });
  it('a bad month', () => {
    expect(mutate((f) => (at(f, 'pockmark').months = [13]))).toMatch(/months/);
  });
  it('a month listed twice', () => {
    expect(mutate((f) => (at(f, 'pockmark').months = [1, 1]))).toMatch(/twice/);
  });
  it('an unknown place', () => {
    expect(mutate((f) => (at(f, 'pockmark').places = ['the-moon']))).toMatch(/places/);
  });
  it('an unknown lookalike', () => {
    expect(mutate((f) => (at(f, 'pockmark').lookalike = 'nobody'))).toMatch(/no lookalike "nobody"/);
  });
  it('a spot where its species doesn’t grow', () => {
    expect(mutate((f) => (f.spots[0]!.place = 'reef'))).toMatch(/doesn't grow in reef/);
  });
  it('an adult species whose item can be traded', () => {
    const its = clone(items) as { id: string; tradable?: boolean }[];
    its.find((i) => i.id === 'lacepipe')!.tradable = true;
    expect(load(fungiFile, its).errors.join('\n')).toMatch(/adult, but "lacepipe" is tradable/);
  });
  it('a spot position that isn’t a number, or has extra fields', () => {
    expect(mutate((f) => (f.spots[0]!.at = { x: 'near', z: 1 }))).toMatch(/at/);
    expect(mutate((f) => (f.spots[0]!.at = { x: 1, z: 2, w: 3 }))).toMatch(/at/);
    expect(mutate((f) => (f.spots[0]!.at = { world: 'moon', x: 1, z: 2 }))).toMatch(/at/);
  });
  it('accepts a spot position, with or without y', () => {
    expect(
      mutate((f) => {
        f.spots[0]!.at = { x: -13.5, z: 112.5 };
        f.spots[1]!.at = { x: 4, z: 8, y: 1.2 };
        f.spots[2]!.at = { world: 'reef', x: 1, z: 2, y: -3 };
      }),
    ).toBe('');
  });
  it('a mushroom spot id that clashes with a gather node (they share refill timers)', () => {
    expect(mutate((f) => (f.spots[0]!.id = 'glowcap-patch-1'))).toMatch(/"glowcap-patch-1" is used twice/);
  });
});

describe('when and where', () => {
  it('reads the month in New York', () => {
    expect(monthNY(JULY_NIGHT)).toBe(7);
    expect(monthNY(Date.UTC(2027, 0, 1, 3, 0))).toBe(12); // 31 December, 22:00 in New York
  });

  it('shows in its months and at its time of day', () => {
    expect(showing(sp('lacepipe'), JULY_NIGHT)).toBe(true);
    expect(showing(sp('lacepipe'), JULY_DAY)).toBe(false);
    expect(showing(sp('lacepipe'), DEC_NIGHT)).toBe(false);
    expect(showing(sp('pockmark'), DEC_DAY)).toBe(true);
  });

  it('a rain-flush species shows only after rain', () => {
    const f = { ...sp('velvet-trumpet'), rainFlush: true };
    expect(showing(f, DEC_DAY)).toBe(false);
    expect(showing(f, DEC_DAY, { rain: true })).toBe(true);
  });
});

describe('picking', () => {
  it('picks a mushroom in season; a patch holds a few caps, and picked bare it regrows on its own timer', () => {
    const spot = spotOf('hushcap');
    let r = ok(pick(spot, DEC_DAY));
    expect(r.player.bag.items[0]).toMatchObject({ item: 'hushcap', qty: 1 });
    expect(r.world.refills[spot]).toBeUndefined(); // caps left: not bare
    for (let i = 1; i < sp('hushcap').cluster.max; i++) {
      const next = apply(
        r.player,
        r.world,
        { type: 'pick', spotId: spot },
        { now: DEC_DAY, rng: createRng(`p${i}`), content: C },
      );
      r = ok(next);
    }
    expect(r.events).toContainEqual({ kind: 'bare', spotId: spot });
    // Bare, and the picked patch itself is the most stressed: slower than its plain regrow time.
    expect(r.world.refills[spot]).toBeGreaterThan(DEC_DAY + sp('hushcap').regrowH * H);
    expect(r.player.fungi?.stripped).toEqual([DEC_DAY]);
    const again = apply(
      r.player,
      r.world,
      { type: 'pick', spotId: spot },
      {
        now: DEC_DAY + H,
        rng: createRng('again'),
        content: C,
      },
    );
    expect(again).toEqual({ error: 'empty' });
  });

  it('nothing to pick out of season', () => {
    expect(pick(spotOf('honey-spire'), DEC_DAY)).toEqual({ error: 'not showing' });
  });

  it('young players (and anyone not known to be adult) can’t pick the dream mushrooms', () => {
    expect(pick(spotOf('lacepipe'), JULY_NIGHT)).toEqual({ error: 'adults only' });
    expect(pick(spotOf('lacepipe'), JULY_NIGHT, { adult: false })).toEqual({ error: 'adults only' });
    const r = ok(pick(spotOf('lacepipe'), JULY_NIGHT, { adult: true }));
    expect(r.player.bag.items[0]).toMatchObject({ item: 'lacepipe' });
  });

  it('the waxshelf needs a knife; the nettlecrown stings without one', () => {
    const knife = withBag([{ item: 'knife', qty: 1 }]);
    expect(pick(spotOf('waxshelf'), DEC_DAY)).toEqual({ error: 'needs a knife' });
    const wax = ok(pick(spotOf('waxshelf'), DEC_DAY, { p: knife }));
    expect(wax.player.bag.items.find((s) => s.item === 'waxshelf-strand')?.qty).toBe(2);
    const june = Date.UTC(2026, 5, 10, 16, 0);
    expect(ok(pick(spotOf('nettlecrown'), june)).events).toContainEqual({
      kind: 'stung',
      item: 'nettlecrown',
    });
    expect(ok(pick(spotOf('nettlecrown'), june, { p: knife })).events.some((e) => e.kind === 'stung')).toBe(
      false,
    );
  });

  it('gives by-products (the weeping knob’s sap)', () => {
    const r = ok(pick(spotOf('weeping-knob'), DEC_DAY));
    expect(r.player.bag.items.map((s) => s.item).sort()).toEqual(['weeping-knob', 'weeping-sap']);
  });
});

describe('the bluewart can kill (Azia)', () => {
  const stack: ItemStack = { item: 'bluewart', qty: 5, madeAt: OCT_DAY };
  const rng = createRng('blue');
  const eatAt = (n: Parameters<typeof eat>[0], now: number) => eat(n, C.defs, stack, now, rng)!;

  it('three in a day kills; two only make you ill', () => {
    const a = eatAt({ hunger: 80 }, OCT_DAY);
    const b = eatAt(a.needs, OCT_DAY + H);
    expect([a.died, b.died, a.ill, b.ill]).toEqual([undefined, undefined, true, true]);
    expect(eatAt(b.needs, OCT_DAY + 2 * H).died).toBe(true);
  });

  it('three spread over days doesn’t', () => {
    const a = eatAt({ hunger: 80 }, OCT_DAY);
    const b = eatAt(a.needs, OCT_DAY + 25 * H);
    expect(eatAt(b.needs, OCT_DAY + 50 * H).died).toBeUndefined();
  });

  it('one kills you if you’re already weak (starving or near death)', () => {
    expect(eatAt({ hunger: 3 }, OCT_DAY).died).toBe(true);
    expect(eatAt({ hunger: 50, nearDeath: true }, OCT_DAY).died).toBe(true);
  });

  it('through apply: surviving one leaves an unsafe hunch; dying reports it, with no hunch', () => {
    const r = ok(
      apply(
        withBag([stack]),
        newWorld(OCT_DAY),
        { type: 'eat', slot: 0 },
        {
          now: OCT_DAY,
          rng: createRng('d'),
          content: C,
        },
      ),
    );
    expect(r.player.fungi?.hunch.bluewart).toBe('unsafe');
    const weak = withBag([stack], { ...newPlayer(), needs: { hunger: 2 } });
    const dead = ok(
      apply(
        weak,
        newWorld(OCT_DAY),
        { type: 'eat', slot: 0 },
        { now: OCT_DAY, rng: createRng('d'), content: C },
      ),
    );
    expect(dead.events[0]).toMatchObject({ kind: 'ate', item: 'bluewart', died: true });
    expect(dead.player.fungi).toBeUndefined();
  });

  it('the tent pantry never feeds you a bluewart (time away never kills)', () => {
    const pantry = { capacity: 10, items: [stack] };
    const away = catchUp({ hunger: 20 }, pantry, C.defs, OCT_DAY, OCT_DAY + 48 * H, createRng('away'));
    expect(away.eaten).toEqual([]);
  });
});

describe('what a settler knows', () => {
  it('Hank names a species only once you’re friends enough', () => {
    const gourd = sp('thinking-gourd');
    expect(hankNames(undefined, gourd, 39)).toMatchObject({ named: false, why: 'not yet' });
    const r = hankNames(undefined, gourd, 40);
    expect(r.named).toBe(true);
    expect(r.knowledge.known).toEqual(['thinking-gourd']);
  });

  it('a name replaces a hunch, and the label changes with it', () => {
    const f = sp('pockmark');
    const hunch = afterEating(undefined, f, false);
    expect(hunch.hunch.pockmark).toBe('safe');
    expect(labelFor(f, hunch, C.defs)).toBe('a violet mushroom pitted with holes');
    const named = hankNames(hunch, f, 0).knowledge;
    expect(named).toEqual({ known: ['pockmark'], hunch: {} });
    expect(labelFor(f, named, C.defs)).toBe('Pockmark');
  });

  it('eating one and living gives a hunch from how it went, never the name', () => {
    const r = ok(
      apply(
        withBag([{ item: 'pockmark', qty: 1, madeAt: DEC_DAY }]),
        newWorld(DEC_DAY),
        { type: 'eat', slot: 0 },
        {
          now: DEC_DAY,
          rng: createRng('e'),
          content: C,
        },
      ),
    );
    expect(r.player.fungi).toEqual({ known: [], hunch: { pockmark: 'safe' } });
  });

  it('a known species stays known after eating it', () => {
    const k = { known: ['bluewart'], hunch: {} };
    expect(afterEating(k, sp('bluewart'), true)).toBe(k);
  });

  it('dying for good leaves a faint hunch of what you knew: safe or not, no names, old hunches gone', () => {
    const k = { known: ['pockmark', 'bluewart', 'lacepipe'], hunch: { hushcap: 'safe' as const } };
    expect(finalDeath(k, F.species, C.defs)).toEqual({
      known: [],
      hunch: { pockmark: 'safe', bluewart: 'unsafe', lacepipe: 'unsafe' },
    });
    expect(finalDeath(undefined, F.species, C.defs)).toEqual(noKnowledge());
  });
});

describe('what the server sends', () => {
  const placedAt = (species: string, at: Record<string, unknown>) => {
    const f = clone(fungiFile) as { species: unknown[]; spots: Record<string, unknown>[] };
    f.spots = f.spots.filter((s) => s.species === species).slice(0, 1);
    f.spots[0]!.at = at;
    return load(f).content!.fungi!;
  };

  it('reef spots wait (the server doesn’t know who is underwater yet); land spots show', () => {
    const now = Date.UTC(2026, 6, 10, 16, 0);
    expect(
      spotsFor(placedAt('beadtuft', { world: 'reef', x: 1, z: 1 }), now, { adult: true }, C.defs, () => true),
    ).toEqual([]);
    expect(
      spotsFor(placedAt('beadtuft', { x: 1, z: 1 }), now, { adult: true }, C.defs, () => true),
    ).toHaveLength(1);
  });

  it('a picked-bare spot is still sent, with no caps (its base stays); a named species shows its name and no hunch', () => {
    const fg = placedAt('pockmark', { x: 1, z: 1 });
    expect(spotsFor(fg, DEC_DAY, { adult: false }, C.defs, () => false)).toMatchObject([{ caps: 0 }]);
    const k = { known: ['pockmark'], hunch: { pockmark: 'safe' as const } };
    expect(spotsFor(fg, DEC_DAY, { adult: false, knowledge: k }, C.defs, () => true)[0]).toMatchObject({
      label: 'Pockmark',
    });
    expect(
      spotsFor(fg, DEC_DAY, { adult: false, knowledge: k }, C.defs, () => true)[0]?.hunch,
    ).toBeUndefined();
  });

  it('labels and unnamed items cover only mushrooms Hank hasn’t named', () => {
    const bag = [{ item: 'bluewart' }, { item: 'pockmark' }, { item: 'knife' }];
    const k = { known: ['pockmark'], hunch: { bluewart: 'unsafe' as const } };
    expect([...unnamedItems(bag, k, F)]).toEqual(['bluewart']);
    expect(inventoryLabels(bag, k, F)).toEqual({
      bluewart: { label: 'a teal mushroom with white warts', hunch: 'unsafe' },
    });
  });

  it('Hank’s lines must cover every species and no others', () => {
    const lines = HankFungiLines.parse(hankFile);
    expect(checkHankLines(lines, F)).toEqual([]);
    const rest = Object.fromEntries(Object.entries(lines.named).filter(([k]) => k !== 'pockmark'));
    expect(checkHankLines({ ...lines, named: { ...rest, nobody: { adult: 'x' } } }, F)).toEqual([
      'hank: no line for "pockmark"',
      'hank: no species "nobody"',
    ]);
  });

  it('a young player hears the young line where there is one', () => {
    const lines = HankFungiLines.parse(hankFile);
    expect(hankLine(lines, { kind: 'named', species: 'hushcap' }, true, 0)).toBe(lines.named.hushcap!.young);
    expect(hankLine(lines, { kind: 'named', species: 'pockmark' }, true, 0)).toBe(
      lines.named.pockmark!.adult,
    );
    expect(hankLine(lines, { kind: 'notYet', species: 'thinking-gourd' }, false, 0)).toBe(lines.notYetGourd);
  });
});

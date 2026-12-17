// Cooking (survival.md §16.3; src/sim/cooking.ts, content/rules/cooking.json, the `cook` action on the server): raw
// meat, fish and eggs cook at a fire into fresh, safe food; recipes are data; rotten food doesn't cook; cooking is
// only at the town's fire or your own standing tent, and the refusal says where the fire is. The Hank slice's meal:
// hunt, cook, eat, end to end.
import { describe, expect, it } from 'vitest';
import cookingFile from '../../content/rules/cooking.json' with { type: 'json' };
import fungiFile from '../../content/rules/fungi.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import items from '../../content/items.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import type { ServerMessage } from '../../shared/messages.ts';
import type { ItemStack } from '../../shared/items.ts';
import { PLACES } from '../../shared/places.ts';
import { checkCooking, cookable, cookOne, CookingFile } from '../../src/sim/cooking.ts';
import { COOKING } from '../../src/sim/config.ts';
import { createRng } from '../../src/sim/rng.ts';
import {
  apply,
  newPlayer,
  newWorld,
  parseSurvivalContent,
  type ApplyResult,
} from '../../src/sim/survival.ts';
import { nextDawn } from '../../src/sim/tents.ts';
import { makeTown, reply } from './harness.ts';

const H = 3_600_000;
const T = Date.UTC(2026, 11, 16, 23); // 18:00 in New York
const clone = <V>(x: V): V => JSON.parse(JSON.stringify(x)) as V;
const load = (cooking: unknown = cookingFile) =>
  parseSurvivalContent(items, scavenging, harvests, fungiFile, 0, cooking);
const loaded = load();
if (!loaded.content) throw new Error(loaded.errors.join('\n'));
const C = loaded.content;
const R = C.cooking ?? [];

const cook = (bag: ItemStack[], slot = 0, now = T): ApplyResult => {
  const p = newPlayer();
  return apply(
    { ...p, bag: { ...p.bag, items: bag } },
    newWorld(now),
    { type: 'cook', slot },
    { now, rng: createRng('c'), content: C },
  );
};
const ok = (r: ApplyResult) => {
  if ('error' in r) throw new Error(r.error);
  return r;
};

describe('recipes (pure)', () => {
  it('the real recipes load and check against the items', () => {
    expect(loaded.errors).toEqual([]);
    expect(R.map((r) => r.id)).toEqual(['roast', 'grill-fish', 'bake-egg']);
  });

  it('every raw meat roasts, every raw fish grills, the egg bakes; nothing else cooks', () => {
    const to = (item: string) => {
      const r = cookOne(R, C.defs, { item, qty: 1, madeAt: T }, T);
      return 'error' in r ? r.error : r.to.item;
    };
    for (const m of [
      'puffhopper-meat',
      'capcrab-meat',
      'gillfinch-meat',
      'mossback-meat',
      'thistlehound-meat',
    ])
      expect(to(m), m).toBe('roast-meat');
    for (const f of ['petalfish-meat', 'veilwing-meat', 'whistlewhorl-meat'])
      expect(to(f), f).toBe('grilled-fish');
    expect(to('gillfinch-egg')).toBe('stone-egg');
    for (const x of ['roast-meat', 'glowcap', 'twig', 'knife']) expect(to(x), x).toBe('cannot cook that');
  });

  it('cooked food is fresh off the fire, whatever the raw one was; rotten food doesn’t cook', () => {
    const stale = cookOne(R, C.defs, { item: 'puffhopper-meat', qty: 3, madeAt: T - 10 * H }, T);
    expect(stale).toEqual({
      from: { item: 'puffhopper-meat', qty: 1, madeAt: T - 10 * H },
      to: { item: 'roast-meat', qty: 1, madeAt: T },
    });
    expect(cookOne(R, C.defs, { item: 'puffhopper-meat', qty: 1, madeAt: T - 100 * H }, T)).toEqual({
      error: 'rotten',
    });
  });

  it('a new recipe is data only; bad data is caught', () => {
    const more = clone(cookingFile);
    more.recipes.push({
      id: 'dry-berries',
      from: { item: 'duskberry' },
      to: { item: 'dried-berries', qty: 1 },
    });
    expect(load(more).content?.cooking?.map((r) => r.id)).toContain('dry-berries');
    const check = (recipes: unknown) => checkCooking(CookingFile.parse({ recipes }).recipes, C.defs);
    expect(check([{ id: 'x', from: { item: 'twig' }, to: { item: 'nope', qty: 1 } }])).toEqual([
      'cooking x: no item "nope"',
    ]);
    expect(check([{ id: 'x', from: { item: 'twig' }, to: { item: 'cap-shard', qty: 1 } }])).toEqual([
      'cooking x: "cap-shard" isn\'t food',
    ]);
    expect(
      check([
        { id: 'a', from: { tags: ['raw', 'meat'] }, to: { item: 'roast-meat', qty: 1 } },
        { id: 'b', from: { item: 'capcrab-meat' }, to: { item: 'stew', qty: 1 } },
      ]),
    ).toContain('cooking: "capcrab-meat" cooks two ways (a, b)');
  });

  it('cookable lists the bag slots that would cook now (the A-menu)', () => {
    const bag = [
      { item: 'twig', qty: 2 },
      { item: 'capcrab-meat', qty: 2, madeAt: T },
      { item: 'gillfinch-egg', qty: 1, madeAt: T - 200 * H },
    ];
    expect(cookable(R, C.defs, bag, T)).toEqual([{ slot: 1, item: 'capcrab-meat', to: 'roast-meat' }]);
  });
});

describe('the cook action (pure)', () => {
  it('one at a time: the raw stack goes down by one, the cooked one goes in', () => {
    const r = ok(cook([{ item: 'mossback-meat', qty: 4, madeAt: T }]));
    expect(r.player.bag.items).toEqual([
      { item: 'mossback-meat', qty: 3, madeAt: T },
      { item: 'roast-meat', qty: 1, madeAt: T },
    ]);
    expect(r.events).toEqual([{ kind: 'cooked', from: 'mossback-meat', item: 'roast-meat', qty: 1 }]);
  });

  it('the last raw one frees its own slot, so a full bag can still cook it; a split stack needs room', () => {
    const p = newPlayer();
    const full = (first: ItemStack) => [
      first,
      ...Array.from({ length: p.bag.capacity - 1 }, (_, i) => ({ item: 'twig', qty: 1, madeAt: T + i })),
    ];
    expect(
      ok(cook(full({ item: 'capcrab-meat', qty: 1, madeAt: T }))).player.bag.items[p.bag.capacity - 1],
    ).toMatchObject({
      item: 'roast-meat',
    });
    expect(cook(full({ item: 'capcrab-meat', qty: 2, madeAt: T }))).toEqual({ error: 'bag full' });
  });

  it('refuses an empty slot, a thing that doesn’t cook, and rotten food', () => {
    expect(cook([], 0)).toEqual({ error: 'no such slot' });
    expect(cook([{ item: 'twig', qty: 1 }])).toEqual({ error: 'cannot cook that' });
    expect(cook([{ item: 'capcrab-meat', qty: 1, madeAt: T - 100 * H }])).toEqual({ error: 'rotten' });
  });
});

// ---- on the server ----

type Of<K extends ServerMessage['type']> = Extract<ServerMessage, { type: K }>;
const FIRE = PLACES.find((p) => p.kind === 'fire');
if (!FIRE) throw new Error('no fire place');

function town(opts: { tentFire?: (playerId: string) => boolean } = {}) {
  const t = makeTown({
    busy: {},
    start: T,
    script: async () => reply({ say: 'Mm.', intent: false }),
    ...opts,
  });
  let n = 0;
  const act = (who: string, action: Parameters<typeof t.core.act>[1]['action'], msgId = `ck-${n++}`) => {
    t.core.act(who, { type: 'act', v: 1, msgId, seqAck: 0, action });
    return msgId;
  };
  const refused = (msgId: string) =>
    t.sent.map((s) => s.m).find((m): m is Of<'error'> => m.type === 'error' && m.replyTo === msgId)?.reason;
  const bag = (who: string) => t.core.survival.get(who).bag.items;
  const give = (who: string, items: ItemStack[]) => {
    const p = t.core.survival.get(who);
    t.core.survival.save(who, { ...p, bag: { ...p.bag, items } }, t.clock.now());
  };
  return { ...t, act, refused, bag, give };
}

describe('cooking on the server', { timeout: 30_000 }, () => {
  it('at the town fire: cooks; a retried message cooks once', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: FIRE.x + COOKING.reachM - 0.5, z: FIRE.z });
    t.give(kip, [{ item: 'capcrab-meat', qty: 2, madeAt: T }]);
    const id = t.act(kip, { type: 'cook', slot: 0 });
    expect(t.refused(id)).toBeUndefined();
    t.act(kip, { type: 'cook', slot: 0 }, id); // the same msgId again
    expect(t.bag(kip)).toEqual([
      { item: 'capcrab-meat', qty: 1, madeAt: T },
      { item: 'roast-meat', qty: 1, madeAt: T },
    ]);
  });

  it('away from any fire: refused, and told where the town fire is', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 60, z: 40 });
    t.give(kip, [{ item: 'capcrab-meat', qty: 1, madeAt: T }]);
    const id = t.act(kip, { type: 'cook', slot: 0 });
    expect(t.refused(id)).toBe("no fire here. The town's cooking fire is by Bernardo's stand");
    expect(t.bag(kip)).toEqual([{ item: 'capcrab-meat', qty: 1, madeAt: T }]);
  });

  /** Kip's tent stands at (60, 40): pitched, away until dawn, back inside it. */
  const camped = (t: ReturnType<typeof town>) => {
    const kip = t.joinAt('Kip', { x: 60, z: 40 });
    t.act(kip, { type: 'pitch', x: 60, z: 40, shape: 'dome', colour: '#c06040' });
    t.core.leave(kip);
    t.online.delete(kip);
    t.clock.advance(nextDawn(t.clock.now()) - t.clock.now() + 60_000);
    t.core.tick();
    t.joinAt('Kip', { x: 60, z: 40 });
    t.give(kip, [{ item: 'petalfish-meat', qty: 1, madeAt: t.clock.now() }]);
    return kip;
  };

  it('not at your own tent for now (Azia, 2026-12-16): the town fire only, and the refusal says where it is', () => {
    const t = town();
    const kip = camped(t);
    expect(t.refused(t.act(kip, { type: 'cook', slot: 0 }))).toBe(
      "no fire here. The town's cooking fire is by Bernardo's stand",
    );
  });

  it('once a story unlocks a fire by your tent (off for everyone now): only at your own standing tent', () => {
    const t = town({ tentFire: () => true });
    const kip = t.joinAt('Kip', { x: 60, z: 40 });
    t.act(kip, { type: 'pitch', x: 60, z: 40, shape: 'dome', colour: '#c06040' });
    t.give(kip, [{ item: 'petalfish-meat', qty: 1, madeAt: T }]);
    expect(t.refused(t.act(kip, { type: 'cook', slot: 0 }))).toMatch(/^no fire here/); // only a claim tonight
    // Away until dawn (offline, as a player would), then back at the standing tent.
    t.core.leave(kip);
    t.online.delete(kip);
    t.clock.advance(nextDawn(t.clock.now()) - t.clock.now() + 60_000);
    t.core.tick();
    t.joinAt('Kip', { x: 60, z: 40 });
    t.give(kip, [{ item: 'petalfish-meat', qty: 1, madeAt: t.clock.now() }]);
    expect(t.refused(t.act(kip, { type: 'cook', slot: 0 }))).toBeUndefined();
    expect(t.bag(kip).map((s) => s.item)).toEqual(['grilled-fish']);
    const mo = t.joinAt('Mo', { x: 60.5, z: 40 });
    t.give(mo, [{ item: 'petalfish-meat', qty: 1, madeAt: t.clock.now() }]);
    expect(t.refused(t.act(mo, { type: 'cook', slot: 0 }))).toMatch(/^no fire here/);
  });

  it('the Hank slice’s meal: cook the catch at the fire, eat it, and hunger rises more than raw would', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: FIRE.x, z: FIRE.z + 1 });
    const p = t.core.survival.get(kip);
    t.core.survival.save(
      kip,
      {
        ...p,
        needs: { ...p.needs, hunger: 30 },
        bag: { ...p.bag, items: [{ item: 'puffhopper-meat', qty: 1, madeAt: T }] },
      },
      T,
    );
    expect(t.refused(t.act(kip, { type: 'cook', slot: 0 }))).toBeUndefined();
    t.act(kip, { type: 'eat', slot: 0 });
    const roast = C.defs.get('roast-meat')?.food?.hunger ?? 0;
    expect(roast).toBeGreaterThan(C.defs.get('puffhopper-meat')?.food?.hunger ?? 0);
    expect(t.core.survival.get(kip).needs.hunger).toBeGreaterThanOrEqual(30 + roast - 1);
    expect(t.bag(kip)).toEqual([]);
  });
});

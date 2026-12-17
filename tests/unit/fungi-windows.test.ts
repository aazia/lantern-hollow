// When mushrooms show (Azia, 2026-12-16: widened to match drafts/mushrooms.md): time windows over clock marks
// (src/sim/clock.ts), wrapping past midnight; jellylamp shows all day and glows only at night (`lit`); dusk rockets,
// picked bare, come back up only at dusk and then stand; SpotView carries `lit` and the patch's cap count.
import { describe, expect, it } from 'vitest';
import fungiFile from '../../content/rules/fungi.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import items from '../../content/items.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import { hollowTime, inWindow, localHour, markHour, nextMark } from '../../src/sim/clock.ts';
import { FungusDef, litNow, showing, spotsFor } from '../../src/sim/fungi.ts';
import { capsNow } from '../../src/sim/mycelium.ts';
import { createRng } from '../../src/sim/rng.ts';
import {
  apply,
  newPlayer,
  newWorld,
  parseSurvivalContent,
  type ApplyResult,
} from '../../src/sim/survival.ts';

const H = 3_600_000;
const loaded = parseSurvivalContent(items, scavenging, harvests, fungiFile);
if (!loaded.content?.fungi) throw new Error(loaded.errors.join('\n'));
const C = loaded.content;
const F = loaded.content.fungi;
const sp = (id: string): FungusDef => {
  const f = F.species.get(id);
  if (!f) throw new Error(`no species ${id}`);
  return f;
};
/** A New York wall-clock time in July (EDT, UTC−4) or October (EDT) or December (EST, UTC−5). */
const july = (day: number, h: number, m = 0) => Date.UTC(2026, 6, day, h + 4, m);
const april = (day: number, h: number, m = 0) => Date.UTC(2026, 3, day, h + 4, m);
const oct = (day: number, h: number, m = 0) => Date.UTC(2026, 9, day, h + 4, m);
const dec = (day: number, h: number, m = 0) => Date.UTC(2026, 11, day, h + 5, m);

function ok(r: ApplyResult) {
  if ('error' in r) throw new Error(r.error);
  return r;
}

describe('clock marks and windows', () => {
  it('marks sit at the phase starts, noon and midnight', () => {
    expect(markHour('dawn')).toBe(5.5);
    expect(markHour('noon')).toBe(12);
    expect(markHour('midnight')).toBe(0);
    expect(hollowTime(july(10, 17, 30)).phase).toBe('dusk');
  });

  it('a window is [from, to) and wraps past midnight', () => {
    const dawnToNoon = { from: 'dawn', to: 'noon' } as const;
    expect(inWindow(5.5, dawnToNoon)).toBe(true);
    expect(inWindow(11.99, dawnToNoon)).toBe(true);
    expect(inWindow(12, dawnToNoon)).toBe(false);
    const duskToDay = { from: 'dusk', to: 'day' } as const;
    for (const h of [17.5, 21, 0, 3, 6, 7.4]) expect(inWindow(h, duskToDay), String(h)).toBe(true);
    for (const h of [7.5, 12, 17.4]) expect(inWindow(h, duskToDay), String(h)).toBe(false);
  });

  it('nextMark finds the next time the clock reaches a mark, across a DST change', () => {
    const t = nextMark(july(10, 9), 'dusk');
    expect(t).toBe(july(10, 17, 30));
    expect(nextMark(july(10, 20), 'dusk')).toBe(july(11, 17, 30));
    expect(nextMark(t, 'dusk')).toBe(t); // already there
    // 8 March 2026 is spring-forward: off by at most an hour, never earlier than asked.
    const before = Date.UTC(2026, 2, 8, 6); // 1:00 EST
    const after = nextMark(before, 'dusk');
    expect(after).toBeGreaterThan(before);
    expect(Math.abs(localHour(after) - 17.5)).toBeLessThanOrEqual(1);
  });
});

describe('the widened mushroom windows (Azia)', () => {
  it('lacepipe: from dusk to the end of dawn', () => {
    const f = sp('lacepipe');
    expect(showing(f, july(10, 17, 45))).toBe(true);
    expect(showing(f, july(10, 23))).toBe(true);
    expect(showing(f, july(11, 6))).toBe(true);
    expect(showing(f, july(11, 8))).toBe(false);
    expect(showing(f, july(11, 15))).toBe(false);
  });

  it('veil lace: dawn to noon', () => {
    const f = sp('veil-lace');
    expect(showing(f, april(10, 5, 45))).toBe(true);
    expect(showing(f, april(10, 11))).toBe(true);
    expect(showing(f, april(10, 12, 30))).toBe(false);
    expect(showing(f, april(10, 2))).toBe(false);
  });

  it('honey spire and nettlecrown: by day', () => {
    for (const id of ['honey-spire', 'nettlecrown']) {
      expect(showing(sp(id), july(10, 9)), id).toBe(true);
      expect(showing(sp(id), july(10, 16)), id).toBe(true);
      expect(showing(sp(id), july(10, 22)), id).toBe(false);
    }
  });

  it('jellylamp: shows all day, glows only at night', () => {
    const f = sp('jellylamp');
    expect(showing(f, dec(16, 12))).toBe(true);
    expect(litNow(f, dec(16, 12))).toBe(false);
    expect(showing(f, dec(16, 23))).toBe(true);
    expect(litNow(f, dec(16, 23))).toBe(true);
    expect(litNow(sp('glowcap'), dec(16, 12))).toBe(true); // no window: glows while it shows
  });

  it('the old one-phase form still parses, as that phase until the next', () => {
    const raw = JSON.parse(JSON.stringify(fungiFile)) as { species: Record<string, unknown>[] };
    const row = raw.species.find((s) => s.id === 'honey-spire');
    if (!row) throw new Error('no honey-spire');
    row.time = 'dusk';
    const f = parseSurvivalContent(items, scavenging, harvests, raw).content?.fungi?.species.get(
      'honey-spire',
    );
    expect(f?.time).toEqual({ from: 'dusk', to: 'night' });
  });
});

describe('dusk rockets come up at dusk and stand', () => {
  const spotId = F.spots.find((s) => s.species === 'dusk-rockets')?.id ?? '';
  const pickAll = (now: number) => {
    let r = ok(
      apply(newPlayer(), newWorld(now), { type: 'pick', spotId }, { now, rng: createRng('d0'), content: C }),
    );
    for (let i = 1; i < sp('dusk-rockets').cluster.max; i++)
      r = ok(
        apply(r.player, r.world, { type: 'pick', spotId }, { now, rng: createRng(`d${i}`), content: C }),
      );
    return r;
  };

  it('visible at any hour while standing; picked bare, back only at a dusk', () => {
    const f = sp('dusk-rockets');
    for (const h of [3, 10, 18, 23]) expect(showing(f, oct(10, h)), String(h)).toBe(true);
    const r = pickAll(oct(10, 9));
    expect(r.events).toContainEqual({ kind: 'bare', spotId });
    const back = r.world.refills[spotId] ?? 0;
    expect(back).toBeGreaterThan(oct(10, 9) + f.regrowH * H - 1);
    expect(hollowTime(back)).toMatchObject({ hour: 17, minute: 30 });
    const m = r.world.mycelium;
    expect(capsNow(m, F, f, spotId, r.world.refills, back - 60_000)).toBe(0);
    expect(capsNow(m, F, f, spotId, r.world.refills, back)).toBeGreaterThan(0);
  });
});

describe('what the client is sent', () => {
  it('SpotView carries the cap count from the state callback, and lit only for species with a lit window', () => {
    const now = dec(16, 12);
    const views = spotsFor(
      F,
      now,
      { adult: true },
      C.defs,
      () => true,
      {},
      (id, f) => ({ caps: capsNow(undefined, F, f, id, {}, now) }),
    );
    const jelly = views.find((v) => v.species === 'jellylamp');
    expect(jelly?.lit).toBe(false);
    expect(jelly?.caps).toBe(sp('jellylamp').cluster.max);
    const other = views.find((v) => v.species !== 'jellylamp');
    expect(other?.lit).toBeUndefined();
  });
});

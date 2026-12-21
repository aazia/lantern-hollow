// Mushroom conditions (plan B3): the weather is the same for everyone and needs no storage; a species can need rain,
// dry, a neighbour, solitude or a flush; the data's first uses; and the server tells you about the weather.
import { describe, expect, it } from 'vitest';
import fungiFile from '../../content/rules/fungi.json' with { type: 'json' };
import items from '../../content/items.json' with { type: 'json' };
import harvests from '../../content/rules/harvests.json' with { type: 'json' };
import scavenging from '../../content/rules/scavenging.json' with { type: 'json' };
import { cannotPickAt, nearOk, showing, type FungusDef, type FungusSpot } from '../../src/sim/fungi.ts';
import { parseSurvivalContent } from '../../src/sim/survival.ts';
import { RAIN_CHANCE, weatherAt } from '../../src/sim/weather.ts';

const loaded = parseSurvivalContent(items, scavenging, harvests, fungiFile);
if (!loaded.content) throw new Error(loaded.errors.join('\n'));
const FG = loaded.content.fungi!;
const sp = (id: string): FungusDef => FG.species.get(id)!;
const DEC_DAY = Date.UTC(2026, 11, 16, 17, 0);
const NOBODY = { adult: true, hasKnife: true };

describe('the weather', () => {
  it('is the same for everyone, and about one block in five is rain', () => {
    const start = Date.UTC(2026, 0, 1, 5, 0);
    let rain = 0;
    const N = 3000;
    for (let i = 0; i < N; i++) {
      const at = start + i * 3 * 3_600_000;
      expect(weatherAt(at)).toEqual(weatherAt(at));
      if (weatherAt(at).raining) rain++;
    }
    expect(rain / N).toBeGreaterThan(RAIN_CHANCE - 0.05);
    expect(rain / N).toBeLessThan(RAIN_CHANCE + 0.05);
  });

  it('wet ground: rain now, or in the block just before', () => {
    const start = Date.UTC(2026, 0, 1, 5, 0);
    for (let i = 0; i < 400; i++) {
      const at = start + i * 3 * 3_600_000;
      const w = weatherAt(at);
      if (w.raining) expect(w.wet).toBe(true);
      const next = weatherAt(at + 3 * 3_600_000);
      if (w.raining && !next.raining) expect(next.wet).toBe(true);
    }
  });
});

describe('needs', () => {
  const needs = (n: FungusDef['needs']): FungusDef => ({ ...sp('pockmark'), needs: n }) as FungusDef;

  it('weather: rain needs wet ground, dry needs none', () => {
    expect(showing(needs({ weather: 'rain' }), DEC_DAY)).toBe(false);
    expect(showing(needs({ weather: 'rain' }), DEC_DAY, { rain: true })).toBe(true);
    expect(showing(needs({ weather: 'dry' }), DEC_DAY, { rain: true })).toBe(false);
    expect(showing(needs({ weather: 'dry' }), DEC_DAY)).toBe(true);
  });

  it('flush: only while its species flushes', () => {
    const f = needs({ flush: true });
    expect(showing(f, DEC_DAY)).toBe(false);
    expect(showing(f, DEC_DAY, { flushing: (id) => id === f.id })).toBe(true);
  });

  it('the data: velvet trumpets come with rain, veil lace is shy', () => {
    expect(sp('velvet-trumpet').needs).toEqual({ weather: 'rain' });
    expect(sp('veil-lace').needs?.alone).toBeGreaterThan(0);
  });

  it('near: needs the other species showing and placed within range', () => {
    const knob = {
      ...sp('weeping-knob'),
      needs: { near: { species: 'velvet-trumpet', withinM: 30 } },
    } as FungusDef;
    const saved = new Map<FungusSpot, FungusSpot['at']>();
    const move = (s: FungusSpot, x: number) => {
      if (!saved.has(s)) saved.set(s, s.at);
      (s as { at?: unknown }).at = { world: 'land', x, z: 0 };
      return s;
    };
    // every trumpet is far away except one
    const trumpets = FG.spots.filter((q) => q.species === 'velvet-trumpet');
    trumpets.forEach((s) => move(s, 900));
    const a = move(
      FG.spots.find((q) => q.species === 'weeping-knob')!,
      0,
    );
    const b = move(trumpets[0]!, 20);
    try {
      expect(nearOk(FG, a, knob, DEC_DAY, { rain: true })).toBe(true); // 20 m: in range, trumpets showing in rain
      expect(nearOk(FG, a, knob, DEC_DAY, {})).toBe(false); // no rain: the trumpets aren't up
      move(b, 50);
      expect(nearOk(FG, a, knob, DEC_DAY, { rain: true })).toBe(false); // too far
    } finally {
      for (const [s, at] of saved) (s as { at?: unknown }).at = at;
    }
  });

  it('alone: shy of company within its range, fine when it is only you', () => {
    const lace = sp('veil-lace');
    const spot = FG.spots.find((q) => q.species === 'veil-lace')!;
    const had = spot.at;
    (spot as { at?: unknown }).at = { world: 'land', x: 0, z: 0 };
    // veil lace shows spring mornings: 10 April, 10:00 in New York
    const APRIL_MORNING = Date.UTC(2026, 3, 10, 14, 0);
    try {
      expect(cannotPickAt(FG, spot, lace, APRIL_MORNING, NOBODY, { peopleNear: () => true })).toBe(
        'not while someone is near',
      );
      expect(cannotPickAt(FG, spot, lace, APRIL_MORNING, NOBODY, { peopleNear: () => false })).toBeNull();
    } finally {
      (spot as { at?: unknown }).at = had;
    }
  });
});

describe('on the server', () => {
  it('you are told the weather on arrival, and it matches the shared weather', async () => {
    const { makeTown, reply } = await import('./harness.ts');
    const t = makeTown({
      busy: {},
      script: async () =>
        reply({
          say: 'Mm.',
          intent: false,
          scores: { relevance: 2, recognition: 1, continuity: 1, warmth: 2 },
          flags: [],
          reason: 'fine',
        }),
    });
    const kip = t.join('Kip');
    const m = t.sent.filter((s) => s.m.type === 'weather' && s.to === kip).at(-1)?.m as
      { raining: boolean; wet: boolean } | undefined;
    expect(m).toEqual(expect.objectContaining(weatherAt(t.clock.now())));
  });
});

// The town project's set dressing (content/world/event-sets.json; shared/event-sets.ts; src/sim/event-sets.ts): the
// data is sound, each set stands on its event's place, nothing is inside a solid, on a trail or in the river (the
// floated lanterns are only ever in it), and what shows follows the server's event times.
import { describe, expect, it } from 'vitest';
import PLACES from '../../content/world/places.json' with { type: 'json' };
import COLLIDERS from '../../content/world/colliders.json' with { type: 'json' };
import RULES from '../../content/rules/town-events.json' with { type: 'json' };
import { EVENT_SETS, EventSetsFile, solidCentre } from '../../shared/event-sets.ts';
import TRUNKS from '../../assets/models/event-props/trunks.json' with { type: 'json' };
import EVENT_SETS_JSON from '../../content/world/event-sets.json' with { type: 'json' };
import { floatAt, setsShown, type EventTimes } from '../../src/sim/event-sets.ts';
import { bankDistance, isWater, riverX } from '../../src/core/terrain.ts';
import { PATHS, pathDistance } from '../../src/core/paths.ts';

const cols = (COLLIDERS as { kind?: string; x: number; z: number; r: number; y0?: number }[]).filter(
  (c) => (c.kind ?? 'circle') === 'circle' && c.y0 === undefined && c.r >= 0.1,
);
/** Gap from (x, z) to the nearest solid, leaving out the piece's own circle. */
const gap = (x: number, z: number, own = 0): number =>
  Math.min(
    ...cols
      .filter((c) => !(own && Math.hypot(c.x - x, c.z - z) < 0.01 && Math.abs(c.r - own) < 0.01))
      .map((c) => Math.hypot(c.x - x, c.z - z) - c.r),
  );
const trailGap = (x: number, z: number) => pathDistance(x, z) - PATHS.width / 2;
const places = (PLACES as { places: { id: string; x: number; z: number }[] }).places;
const kinds = (RULES as { kinds: Record<string, { place: string }> }).kinds;

describe('event sets: the data', () => {
  it('parses, one set per event kind, on that kind’s place', () => {
    expect(() => EventSetsFile.parse(EVENT_SETS_JSON)).not.toThrow();
    for (const s of EVENT_SETS) {
      expect(kinds[s.kind], s.kind).toBeDefined();
      expect(s.place, s.kind).toBe(kinds[s.kind]?.place);
      const p = places.find((q) => q.id === s.place);
      expect(p, s.place).toBeDefined();
      for (const q of s.pieces) expect(Math.hypot(q.x - p!.x, q.z - p!.z), q.id).toBeLessThan(8);
    }
    expect(EVENT_SETS.map((s) => s.kind).sort()).toEqual(['lantern-evening', 'reading-circle']);
  });
  it('the solid pieces are in colliders.json (from tools/world/colliders.mjs)', () => {
    for (const s of EVENT_SETS)
      for (const p of s.pieces.filter((q) => q.solid)) {
        const [x, z] = solidCentre(p);
        expect(
          cols.some((c) => Math.hypot(c.x - x, c.z - z) < 0.01 && Math.abs(c.r - p.solid!) < 0.01),
          p.id,
        ).toBe(true);
      }
  });
  it('each palm (Azia: yes, 2026-12-17) is solid round its trunk as the tool measured it, and frames the circle', () => {
    const rc = EVENT_SETS.find((s) => s.kind === 'reading-circle')!;
    const palms = rc.pieces.filter((p) => p.model.startsWith('palm-small'));
    expect(palms.map((p) => p.model).sort()).toEqual(['palm-small-a', 'palm-small-b', 'palm-small-c']);
    for (const p of palms) {
      const t = (TRUNKS as Record<string, { x: number; z: number; r: number }>)[p.model]!;
      expect(p.phase, p.id).toBe('always');
      expect(p.solid, p.id).toBeCloseTo(t.r, 2);
      expect(p.solidAt, p.id).toEqual([t.x, t.z]);
      // round the circle, outside its seats and stands, clear of the stone
      const d = Math.hypot(p.x - -21.1, p.z - 112.2);
      expect(d, p.id).toBeGreaterThan(3.8);
      expect(d, p.id).toBeLessThan(5);
    }
  });
});

describe('event sets: where things stand', () => {
  it('every piece is on dry ground, out of every solid and off the trails', () => {
    for (const s of EVENT_SETS)
      for (const p of s.pieces.filter((q) => q.model !== 'pages')) {
        // (the pages lie on the stone)
        const r = p.solid ?? 0.15;
        const [cx, cz] = solidCentre(p);
        expect(gap(cx, cz, p.solid), `${s.kind} ${p.id}`).toBeGreaterThanOrEqual(r);
        expect(bankDistance(p.x, p.z), `${s.kind} ${p.id}`).toBeGreaterThan(1);
        expect(trailGap(p.x, p.z), `${s.kind} ${p.id}`).toBeGreaterThanOrEqual(0.2);
      }
  });
  it('every stand is open ground a body fits on, off the trails and clear of the seats and stone', () => {
    for (const s of EVENT_SETS) {
      expect(s.stands.length, s.kind).toBeGreaterThanOrEqual(6);
      for (const [x, z] of s.stands) {
        expect(gap(x, z), `${s.kind} (${x}, ${z})`).toBeGreaterThanOrEqual(0.4);
        expect(trailGap(x, z), `${s.kind} (${x}, ${z})`).toBeGreaterThanOrEqual(0.3);
        expect(bankDistance(x, z), `${s.kind} (${x}, ${z})`).toBeGreaterThan(1);
        for (const p of s.pieces.filter((q) => q.model !== 'pages'))
          expect(Math.hypot(p.x - x, p.z - z), `${s.kind} (${x}, ${z}) ${p.id}`).toBeGreaterThanOrEqual(
            p.solid ? p.solid + 0.3 : 0.5,
          );
      }
      // and apart from each other
      for (const a of s.stands)
        for (const b of s.stands)
          if (a !== b) expect(Math.hypot(a[0] - b[0], a[1] - b[1]), s.kind).toBeGreaterThanOrEqual(0.7);
    }
  });
  it('the floated lanterns set off in the river by the shore and stay in it, drifting downstream', () => {
    const f = EVENT_SETS.find((s) => s.float)?.float;
    expect(f).toBeDefined();
    for (const [x, z] of f!.bank) expect(isWater(x, z), `(${x}, ${z})`).toBe(true);
    for (let i = 0; i < f!.count; i++) {
      let lastZ = Infinity;
      for (let secs = 0; secs <= f!.minutes * 60; secs += 30) {
        const q = floatAt(f!.bank, i, f!.count, secs, f!.speed, riverX);
        expect(isWater(q.x, q.z), `lantern ${i} at ${secs}s (${q.x.toFixed(1)}, ${q.z.toFixed(1)})`).toBe(
          true,
        );
        expect(q.z).toBeLessThanOrEqual(lastZ);
        lastZ = q.z;
      }
    }
  });
});

describe('event sets: what shows when', () => {
  const H = 3_600_000;
  const day = Date.UTC(2027, 0, 8, 11); // 06:00 New York
  const ev = (over: Partial<EventTimes> = {}): EventTimes => ({
    kind: 'lantern-evening',
    state: 'announced',
    setupAt: day,
    startsAt: day + 13 * H,
    endsAt: day + 15 * H,
    ...over,
  });
  const at = (events: EventTimes[], now: number) => setsShown(EVENT_SETS, events, now);
  it('with no events, only the places themselves (the reading stone)', () => {
    for (const [, s] of at([], day)) {
      expect([...s.phases]).toEqual(['always']);
      expect(s.float).toBeNull();
    }
  });
  it('set up from 06:00 on the day, live from the start, the lanterns floated in the last minutes, gone at the end', () => {
    expect([...at([ev()], day - 1).get('lantern-evening')!.phases]).toEqual(['always']);
    expect([...at([ev()], day).get('lantern-evening')!.phases].sort()).toEqual(['always', 'setup']);
    const live = at([ev({ state: 'happening' })], day + 13.5 * H).get('lantern-evening')!;
    expect([...live.phases].sort()).toEqual(['always', 'live', 'setup']);
    expect(live.float).toBeNull();
    const late = at([ev({ state: 'happening' })], day + 15 * H - 10 * 60_000).get('lantern-evening')!;
    expect(late.float).toBeCloseTo(0.5, 5);
    expect([...at([ev({ state: 'happening' })], day + 15 * H).get('lantern-evening')!.phases]).toEqual([
      'always',
    ]);
    // another kind's set doesn't stir
    expect([...at([ev()], day + H).get('reading-circle')!.phases]).toEqual(['always']);
  });
  it('a done or fizzled event shows nothing, whatever the time', () => {
    for (const state of ['done', 'fizzled'] as const)
      expect([...at([ev({ state })], day + 14 * H).get('lantern-evening')!.phases]).toEqual(['always']);
  });
  it('each evening of the reading circle sets up its own day', () => {
    const second = ev({
      kind: 'reading-circle',
      setupAt: day + 48 * H,
      startsAt: day + 61 * H,
      endsAt: day + 62.5 * H,
    });
    expect([...at([second], day + 14 * H).get('reading-circle')!.phases]).toEqual(['always']);
    expect([...at([second], day + 50 * H).get('reading-circle')!.phases].sort()).toEqual(['always', 'setup']);
  });
});

// The director (src/sim/director.ts, living-npcs.md §14.6): caps, cooldowns, the evening slot, quiet NPCs,
// runaway damping, Forum picks and the later features' hooks.
import { describe, expect, it } from 'vitest';
import { DIRECTOR } from '../../src/sim/config.ts';
import {
  allow,
  eveningPlan,
  forumPicks,
  pairKey,
  pickTalk,
  quietNpcs,
  townHealth,
  type DirectorEvent,
  type DirectorState,
  type ForumCandidate,
  type Pos,
  type TalkContext,
} from '../../src/sim/director.ts';
import { createRng } from '../../src/sim/rng.ts';

const H = 3_600_000;
const D = 24 * H;
/** 2027-01-15 12:00 in New York. */
const NOON = 1_800_000_000_000 + 9 * H;
const EVENING = NOON + 7 * H; // 19:00
const NIGHT = NOON + 14 * H; // 02:00 the next day
const CAST = ['bagel', 'simone', 'hank', 'bernardo', 'lune', 'augie'];
const npcs: Pos[] = CAST.map((id, i) => ({ id, x: i * 40, z: 0 }));
const talk = (a: string, b: string, at: number, nearPlayers = false): DirectorEvent => ({
  kind: 'npcTalk',
  actors: [a, b],
  at,
  nearPlayers,
});
const state = (log: DirectorEvent[] = [], active = NOON - H): DirectorState => ({
  log,
  lastActive: Object.fromEntries(CAST.map((id) => [id, active])),
});
const ctx = (now: number, over: Partial<TalkContext> = {}): TalkContext => ({
  now,
  npcs,
  players: [],
  bond: () => 0,
  tickMs: 60_000,
  ...over,
});

describe('allow', () => {
  it('a pair waits before talking again; an NPC talks at most so often a day', () => {
    const s = state([talk('bagel', 'hank', NOON - H)]);
    expect(allow(s, 'npcTalk', ['hank', 'bagel'], NOON).ok).toBe(false);
    expect(allow(s, 'npcTalk', ['hank', 'bagel'], NOON + DIRECTOR.talk.pairCooldownH * H).ok).toBe(true);
    const busy = state(
      Array.from({ length: DIRECTOR.talk.npcPerDay }, (_, i) =>
        talk('hank', CAST[(i % 4) + 2] ?? 'x', NOON - i * 60_000),
      ),
    );
    expect(allow(busy, 'npcTalk', ['hank', 'simone'], NOON + 60_000)).toEqual({
      ok: false,
      why: 'hank has talked enough today',
    });
    expect(allow(state(), 'npcTalk', ['hank', 'hank'], NOON).ok).toBe(false);
  });

  it('no pair takes more than its share of recent talks', () => {
    const log = Array.from({ length: 20 }, (_, i) =>
      i < 6 ? talk('bagel', 'hank', NOON - (i + 1) * 7 * H) : talk('lune', 'augie', NOON - (i + 1) * 7 * H),
    );
    expect(allow(state(log), 'npcTalk', ['bagel', 'hank'], NOON).ok).toBe(false);
    expect(allow(state(log), 'npcTalk', ['simone', 'hank'], NOON).ok).toBe(true);
  });

  it('one shared moment an evening, only in the evening; big events capped per day', () => {
    expect(allow(state(), 'moment', ['lune'], NOON).ok).toBe(false);
    expect(allow(state(), 'moment', ['lune'], EVENING).ok).toBe(true);
    expect(
      allow(state([{ kind: 'moment', actors: ['lune'], at: EVENING - 60_000 }]), 'moment', [], EVENING).ok,
    ).toBe(false);
    const big = Array.from({ length: DIRECTOR.bigPerDay }, (_, i) => ({
      kind: 'moment' as const,
      actors: [],
      at: NOON - i * 60_000,
    }));
    expect(allow(state(big), 'moment', [], EVENING)).toEqual({
      ok: false,
      why: 'big events for today are used up',
    });
  });

  it('later features are declared but off in v1', () => {
    for (const k of ['duel', 'birth', 'meeting', 'attack', 'awakening'] as const)
      expect(allow(state(), k, ['hank'], NOON, { joinedAt: 0, laterShare: 0 })).toEqual({
        ok: false,
        why: `${k} is not on yet`,
      });
  });
});

describe('pickTalk', () => {
  it('nothing without a reason to talk; news, closeness and tension are reasons', () => {
    const idle = state([], NOON - 30 * H); // active 30 h ago: not news, not yet quiet
    const always = (s: DirectorState, c: TalkContext) => {
      for (let i = 0; i < 200; i++) {
        const p = pickTalk(s, c, createRng(`r${i}`));
        if (p) return p;
      }
      return null;
    };
    expect(always(idle, ctx(NOON, { players: [{ id: 'kip', x: 0, z: 0 }] }))).toBeNull();
    const fond = always(idle, ctx(NOON, { players: [{ id: 'kip', x: 0, z: 0 }], bond: () => 50 }));
    expect(fond?.reason).toBe('confidence');
    const cross = always(idle, ctx(NOON, { players: [{ id: 'kip', x: 0, z: 0 }], bond: () => -30 }));
    expect(cross?.reason).toBe('tension');
    expect(always(state(), ctx(NOON, { players: [{ id: 'kip', x: 0, z: 0 }] }))?.reason).toBe('news');
  });

  it('about one talk an hour while players are online; none in the day with nobody online', () => {
    let n = 0;
    for (let t = 0; t < 600; t++)
      if (
        pickTalk(
          state(),
          ctx(NOON + t * 60_000, { players: [{ id: 'kip', x: 900, z: 0 }] }),
          createRng(`h${t}`),
        )
      )
        n++;
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThan(18);
    let quiet = 0;
    for (let t = 0; t < 300; t++) if (pickTalk(state(), ctx(NOON + t * 60_000), createRng(`q${t}`))) quiet++;
    expect(quiet).toBe(0);
  });

  it('favours pairs players can overhear, most of all in the evening slot', () => {
    const kip = [{ id: 'kip', x: 0, z: 0 }]; // near bagel (x 0) only
    let near = 0;
    let all = 0;
    for (let i = 0; i < 400; i++) {
      const p = pickTalk(state(), ctx(EVENING, { players: kip, tickMs: 3_600_000 }), createRng(`e${i}`));
      if (!p) continue;
      all++;
      if (p.nearPlayers) near++;
    }
    // 5 of 15 pairs include bagel; weighted 6×, about 75% of picks.
    expect(near / all).toBeGreaterThan(0.6);
  });

  it('a whole-town grudge against one NPC is damped and turned towards repair', () => {
    const bond = (a: string, b: string) => (b === 'hank' && a !== 'hank' ? -70 : a === 'hank' ? -70 : 50);
    expect(townHealth(CAST, bond).grudges).toEqual(['hank']);
    let tension = 0;
    let withHank = 0;
    for (let i = 0; i < 300; i++) {
      const p = pickTalk(
        state(),
        ctx(NOON, { players: [{ id: 'kip', x: 900, z: 0 }], bond, tickMs: 3_600_000 }),
        createRng(`g${i}`),
      );
      if (!p || (p.a !== 'hank' && p.b !== 'hank')) continue;
      withHank++;
      if (p.reason === 'tension') tension++;
    }
    expect(withHank).toBeGreaterThan(0);
    expect(tension).toBe(0);
  });

  it('quiet NPCs are found and boosted', () => {
    const s: DirectorState = { log: [], lastActive: { ...state().lastActive, lune: NOON - 3 * D } };
    expect(quietNpcs(s, CAST, NOON)).toEqual(['lune']);
    let lune = 0;
    for (let i = 0; i < 300; i++) {
      const p = pickTalk(
        s,
        ctx(NOON, { players: [{ id: 'kip', x: 900, z: 0 }], tickMs: 3_600_000 }),
        createRng(`l${i}`),
      );
      if (p && (p.a === 'lune' || p.b === 'lune')) lune++;
    }
    expect(lune / 300).toBeGreaterThan(0.45); // 5 of 15 pairs, boosted 3×
  });

  it('is deterministic', () => {
    const c = ctx(EVENING, { players: [{ id: 'kip', x: 0, z: 0 }], tickMs: 3_600_000 });
    expect(pickTalk(state(), c, createRng('d'))).toEqual(pickTalk(state(), c, createRng('d')));
  });
});

describe('where talks happen', () => {
  it('while players are online, only NPCs within meetM of each other talk; overnight with nobody online, anyone', () => {
    const npcs: Pos[] = [
      { id: 'a', x: 0, z: 0 },
      { id: 'b', x: DIRECTOR.talk.meetM - 1, z: 0 },
      { id: 'c', x: 500, z: 0 },
    ];
    const pairs = (players: Pos[], now: number) => {
      const seen = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const p = pickTalk(
          { log: [], lastActive: {} },
          { now, npcs, players, bond: () => 0, tickMs: 3_600_000, meetM: DIRECTOR.talk.meetM },
          createRng(`m${i}`),
        );
        if (p) seen.add(pairKey(p.a, p.b));
      }
      return [...seen].sort();
    };
    expect(pairs([{ id: 'p', x: 0, z: 0 }], NOON)).toEqual(['a|b']);
    expect(pairs([], NOON + 14 * H).length).toBeGreaterThan(1);
  });
});

describe('overnight and the evening', () => {
  it('2–3 talks a night with nobody online', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const log: DirectorEvent[] = [];
      const rng = createRng(`n${seed}`);
      for (let t = NIGHT - 2 * H; t < NIGHT + 5 * H; t += 60_000) {
        const p = pickTalk(state(log), ctx(t), rng);
        if (p) log.push(talk(p.a, p.b, t));
      }
      expect(log.length).toBeGreaterThanOrEqual(DIRECTOR.talk.overnight.min);
      expect(log.length).toBeLessThanOrEqual(DIRECTOR.talk.overnight.max);
    }
  });

  it('the evening owes one talk near players and one moment, then nothing', () => {
    expect(eveningPlan(state(), NOON)).toEqual({ talkNear: false, moment: false });
    expect(eveningPlan(state(), EVENING)).toEqual({ talkNear: true, moment: true });
    const done = state([
      talk('bagel', 'hank', EVENING - 30 * 60_000, true),
      { kind: 'moment', actors: [], at: EVENING - 60_000 },
    ]);
    expect(eveningPlan(done, EVENING)).toEqual({ talkNear: false, moment: false });
  });
});

describe('The Forum', () => {
  const c = (
    key: string,
    npcs: string[],
    bondChange: number,
    extra: Partial<ForumCandidate> = {},
  ): ForumCandidate => ({
    key,
    npcs,
    bondChange,
    ...extra,
  });

  it('notable items only, best first, at most so many per issue and per NPC', () => {
    const picks = forumPicks(state(), [
      c('dull', ['augie', 'lune'], 2),
      c('h1', ['hank', 'simone'], 20),
      c('h2', ['hank', 'bagel'], 15),
      c('h3', ['hank', 'lune'], 30),
      c('b1', ['bernardo', 'augie'], 0, { first: true }),
      c('p1', ['simone'], 4, { player: true }),
      c('l1', ['lune', 'bagel'], 10),
    ]);
    // Scores: h3 6, h1 4, h2 3 (but Hank is full), p1 2.3, b1 2, l1 2 (ties by key), dull 0.4 (not notable).
    expect(picks.map((p) => p.key)).toEqual(['h3', 'h1', 'p1', 'b1', 'l1']);
    expect(picks.length).toBeLessThanOrEqual(DIRECTOR.forum.items);
    expect(picks.map((p) => p.key)).not.toContain('dull');
    for (const id of CAST)
      expect(picks.filter((p) => p.npcs.includes(id)).length).toBeLessThanOrEqual(DIRECTOR.forum.perNpc);
    expect(picks[0]?.key).toBe('h3');
  });

  it('never repeats an item from the last few issues', () => {
    const s = state([{ kind: 'forumIssue', actors: ['hank'], at: NOON - D, keys: ['h1'] }]);
    expect(forumPicks(s, [c('h1', ['hank', 'simone'], 20)]).map((p) => p.key)).toEqual([]);
    expect(pairKey('b', 'a')).toBe('a|b');
  });
});

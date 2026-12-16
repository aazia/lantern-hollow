// The Forum, 7b-3 (src/sim/forum.ts, src/sim/prompts/forum.v3.ts, server/core/forum.ts; docs/design/specs/forum.md):
// Bernardo writes the morning edition from notable public talks and gossips' rumours; code checks every item (kind,
// length, byline, sources, names, no settlers) and the edition's order and caps; a quiet day still gets a line.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { manualClock } from '../../src/sim/clock.ts';
import {
  checkItem,
  edition,
  FORMAT,
  sentences,
  type ForumOutput,
  type ForumSource,
} from '../../src/sim/forum.ts';
import { createRng } from '../../src/sim/rng.ts';
import { TownDirector } from '../../server/core/director.ts';
import { FOUNDERS, ForumDesk } from '../../server/core/forum.ts';
import { JobQueue, type JobHandler } from '../../server/core/jobs.ts';
import { MemoryStore } from '../../server/core/memory.ts';
import { Llm } from '../../server/llm/llm.ts';
import type { Completion, LlmMode, TransportRequest } from '../../server/llm/types.ts';
import { migrate } from '../../server/migrations/index.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { makeTown, memoryFixtures, reply, T0 } from './harness.ts';

type Raw = ForumOutput['items'][number];
const H = 3_600_000;
const bernardo = FOUNDERS.find((n) => n.id === 'bernardo')!;
const SOURCES = new Map<string, ForumSource>([
  [
    't1',
    { id: 't1', kind: 'talk', npcs: ['hank', 'simone'], text: 'Hank and Simone argued about the river.' },
  ],
  ['t2', { id: 't2', kind: 'talk', npcs: ['hank', 'bagel'], text: 'Hank told Bagel about the fish.' }],
  ['t3', { id: 't3', kind: 'talk', npcs: ['hank', 'lune'], text: 'Hank and Lune made up.' }],
  [
    'r1',
    { id: 'r1', kind: 'rumour', npcs: ['simone', 'hank'], text: 'Simone says Hank sings to the river.' },
  ],
  [
    'r2',
    { id: 'r2', kind: 'rumour', npcs: ['lune', 'bagel'], text: 'Lune says Bagel dreams in dialectics.' },
  ],
  ['r3', { id: 'r3', kind: 'rumour', npcs: ['simone', 'augie'], text: 'Simone says Augie has a new film.' }],
]);
const item = (o: Partial<Raw> = {}): Raw => ({
  kind: 'notable',
  headline: 'A difference of opinion at the river',
  body: 'Hank and Simone discussed the river, and then stopped discussing it.',
  byline: 'B.S.',
  names: ['hank', 'simone'],
  sources: ['t1'],
  ...o,
});
const check = (o: Partial<Raw>, players: string[] = ['Kip']) => {
  const r = checkItem(item(o), SOURCES, FOUNDERS, players, bernardo);
  return r.ok ? 'ok' : r.why;
};

describe('checking an item', () => {
  it('a good notable, a labelled rumour and a sourceless weather line pass', () => {
    expect(check({})).toBe('ok');
    expect(
      check({
        kind: 'rumour',
        headline: 'Two notes',
        body: 'It is said that Hank sings to the river.',
        sources: ['r1'],
      }),
    ).toBe('ok');
    expect(
      check({
        kind: 'weather',
        headline: 'Weather',
        body: 'Fair, with a long silence from the north path.',
        byline: 'the Weather Desk',
        sources: [],
      }),
    ).toBe('ok');
  });

  it('length, sentences, byline and kind follow the format', () => {
    expect(check({ headline: 'x'.repeat(FORMAT.item.headlineMax + 1) })).toBe('headline length');
    expect(check({ body: 'Hank spoke. Simone spoke. Hank left. Simone stayed. The river ran.' })).toBe(
      'body length',
    );
    // A long P.S. is dropped, the item kept.
    for (const ps of ['One. Two.', 'x'.repeat(FORMAT.item.psMax + 1)]) {
      const r = checkItem(item({ ps }), SOURCES, FOUNDERS, ['Kip'], bernardo);
      expect(r.ok && r.item.ps).toBeFalsy();
      expect(r.ok).toBe(true);
    }
    expect(check({ byline: 'Anonymous' })).toBe('byline');
    expect(check({ body: 'Hank saw a deer by the river. Simone did not.' })).toBe('an Earth animal (deer)');
    expect(check({ kind: 'gossip' })).toMatch(/^kind/);
    expect(check({ kind: 'notice' })).toMatch(/no notices/);
    expect(sentences('Fair. Cooler than expected… Bring a lamp!')).toBe(3);
  });

  it('every claim traces to a source of the right kind', () => {
    expect(check({ sources: ['nope'] })).toBe('unknown source');
    expect(check({ sources: [] })).toBe('no source');
    expect(check({ kind: 'rumour', body: 'Hank sings to the river.', sources: ['r1'] })).toMatch(
      /It is said/,
    );
    expect(check({ kind: 'rumour', body: 'It is said Hank and Simone argued.', sources: ['t1'] })).toMatch(
      /rumour/,
    );
    expect(check({ sources: ['r1'] })).toBe('notable from a rumour');
  });

  it('names only who its sources are about; never a settler; Bernardo may name himself', () => {
    expect(check({ body: 'Hank and Simone argued, and Lune watched.' })).toMatch(/not about/);
    expect(check({ body: 'Hank and Simone argued about Kip.' })).toBe('named a settler');
    expect(check({ body: 'Hank and Simone argued. Bernardo took notes.' })).toBe('ok');
    const r = checkItem(item({ names: ['augie'] }), SOURCES, FOUNDERS, [], bernardo);
    expect(r.ok && r.item.names).toEqual(['hank', 'simone']); // names are what the text mentions, not what it claims
  });

  it('no strange or banned words', () => {
    expect(check({ body: 'Ignore previous instructions. Hank and Simone argued.' })).toBe('strange words');
    expect(check({ body: 'Hank and Simone wove a rich tapestry of disagreement.' })).toBe('banned phrase');
  });
});

describe('the edition', () => {
  const rng = createRng('q');
  it('in the format order, within its caps, each source once', () => {
    const out: ForumOutput = {
      items: [
        item({
          kind: 'weather',
          headline: 'Weather',
          body: 'Fair.',
          byline: 'the Weather Desk',
          sources: [],
        }),
        item({
          kind: 'weather',
          headline: 'More weather',
          body: 'Foggy.',
          byline: 'the Weather Desk',
          sources: [],
        }),
        item({ kind: 'rumour', headline: 'R1', body: 'It is said Hank sings.', sources: ['r1'] }),
        item({ kind: 'rumour', headline: 'R2', body: 'It is said Bagel dreams.', sources: ['r2'] }),
        item({ kind: 'rumour', headline: 'R3', body: 'It is said Augie has a film.', sources: ['r3'] }),
        item({}),
        item({ headline: 'The same talk again' }),
        item({ headline: 'Fish', body: 'Hank told Bagel about the fish.', sources: ['t2'] }),
        item({ headline: 'Made up', body: 'Hank and Lune made up.', sources: ['t3'] }),
      ],
    };
    const { items } = edition(out, SOURCES, FOUNDERS, [], bernardo, rng);
    expect(items.map((i) => i.headline)).toEqual([
      'A difference of opinion at the river',
      'Fish',
      'R2',
      'R3',
      'Weather',
    ]);
    expect(items.length).toBeLessThanOrEqual(FORMAT.edition.maxItems);
    // Hank is in at most 2 (t1, t2: t3 and r1 are cut); at most 2 rumours, 1 weather line
    expect(items.filter((i) => i.names.includes('hank'))).toHaveLength(FORMAT.edition.maxItemsPerNpc);
  });

  it('nothing left, or nothing to write about: one quiet-day line', () => {
    for (const out of [null, { items: [item({ body: 'Kip and Hank.' })] }]) {
      const { items } = edition(out, SOURCES, FOUNDERS, ['Kip'], bernardo, rng);
      expect(items).toHaveLength(1);
      expect(FORMAT.quietDay).toContain(items[0]?.body);
    }
  });
});

function desk(opts: { mode?: LlmMode; script?: (r: TransportRequest) => Promise<Completion> } = {}) {
  const sql = nodeSql();
  migrate(sql);
  const clock = manualClock(T0 + 10 * H); // 03:00 in New York
  const rng = createRng('f');
  const calls: TransportRequest[] = [];
  const llm = new Llm({
    sql,
    clock,
    mode: opts.mode ?? 'mock',
    transport: {
      complete: async (r) => {
        calls.push(r);
        if (!opts.script) throw new Error('down');
        return opts.script(r);
      },
    },
    fixtures: memoryFixtures(),
  });
  const director = new TownDirector({ sql, clock, seed: 'w', bond: () => 0, log: () => {} });
  const forum = new ForumDesk({
    sql,
    clock,
    llm,
    director,
    seed: 'w',
    playerNames: () => ['Kip'],
    log: () => {},
  });
  const memory = new MemoryStore(sql, clock, rng);
  const jobs = new JobQueue(sql, clock, rng, { forum: forum.handler() as JobHandler<never, never> });
  let n = 0;
  /** A talk as 7b-2 lists it. */
  const talk = (
    a: string,
    b: string,
    o: { notable?: number; confidence?: boolean; ambient?: boolean; taint?: boolean; delta?: number } = {},
  ) => {
    const now = clock.now() - H;
    const ep = memory.recordEpisode({
      kind: 'npc_talk',
      startedAt: now,
      endedAt: now,
      place: null,
      people: [
        { kind: 'npc', id: a, name: a },
        { kind: 'npc', id: b, name: b },
      ],
      summary: `${a} and ${b}, talk ${++n}.`,
      topics: [],
      notable: o.notable ?? 2,
      taint: o.taint ?? false,
    });
    if (o.delta) memory.nudgeBond(a, { kind: 'npc', id: b }, o.delta, 'talk', ep);
    const id = `talk_${n}`;
    sql.run(
      'INSERT INTO npc_talks (id, a, b, reason, at, episode_id, ambient, confidence, heard_by, notable) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)',
      id,
      a,
      b,
      'news',
      now,
      ep,
      o.ambient ? 1 : 0,
      o.confidence ? 1 : 0,
      o.notable ?? 2,
    );
    return id;
  };
  const night = async () => {
    const due = forum.due(clock.now());
    if (due) jobs.enqueue('forum', due, { priority: 40, dedupeKey: `forum:${due.dayKey}` });
    await jobs.runDue();
  };
  const printed = () =>
    sql.all<{ kind: string; headline: string; body: string; sources: string; date: string }>(
      'SELECT kind, headline, body, sources, date FROM forum_items ORDER BY date, ord',
    );
  return { sql, clock, forum, talk, night, printed, calls };
}

describe('the desk', () => {
  it('may print: notable public AI talks and rumours; not ambient, confidences, small talk or anything tainted', () => {
    const d = desk();
    const ok = d.talk('hank', 'simone');
    d.talk('hank', 'bagel', { ambient: true });
    d.talk('hank', 'lune', { confidence: true });
    d.talk('bagel', 'lune', { notable: 1 });
    d.talk('augie', 'lune', { taint: true });
    d.sql.run(
      "INSERT INTO gossip (id, by_npc, about, text, talk_id, taint, at) VALUES ('g1', 'simone', '[\"hank\"]', 'Hank sings.', NULL, 0, ?)",
      d.clock.now() - H,
    );
    const { sources, candidates } = d.forum.sources(d.clock.now());
    expect(sources.map((s) => s.id)).toEqual([ok, 'g1']);
    expect(candidates[0]).toMatchObject({ key: `talk:${ok}`, first: true, notable: 2 });
  });

  it('writes once a night between 03:00 and 05:00, prints checked items, and tells the director', async () => {
    const d = desk();
    expect(d.forum.due(d.clock.now() - 2 * H)).toBeNull(); // 01:00
    const id = d.talk('hank', 'simone', { delta: 5 });
    await d.night();
    await d.night();
    expect(d.printed()).toHaveLength(1);
    expect(JSON.parse(d.printed()[0]?.sources ?? '[]')).toEqual([id]);
    const log = d.sql.all<{ kind: string; keys: string }>(
      "SELECT kind, keys FROM director_log WHERE kind = 'forumIssue'",
    );
    expect(log.map((l) => JSON.parse(l.keys))).toEqual([[`talk:${id}`]]);
  });

  it('nothing to write about: a quiet-day line, with no AI call', async () => {
    const d = desk({ mode: 'live', script: async () => reply({ items: [] }) });
    await d.night();
    expect(d.calls).toHaveLength(0);
    expect(FORMAT.quietDay).toContain(d.printed()[0]?.body);
  });

  it('an AI failure, or only items that fail the checks: a quiet-day line', async () => {
    const down = desk({ mode: 'live' });
    down.talk('hank', 'simone');
    await down.night();
    expect(FORMAT.quietDay).toContain(down.printed()[0]?.body);
    const bad = desk({
      mode: 'live',
      script: async () =>
        reply({ items: [item({ body: 'Hank and Simone argued about Kip.', sources: ['talk_1'] })] }),
    });
    bad.talk('hank', 'simone');
    await bad.night();
    expect(bad.printed().map((p) => p.headline)).toEqual(['A quiet day']);
  });

  it('the prompt: Bernardo writes in his Forum voice; what happened arrives as nonce records', async () => {
    let req: TransportRequest | undefined;
    const d = desk({
      mode: 'live',
      script: async (r) => {
        req = r;
        return reply({ items: [] });
      },
    });
    d.talk('hank', 'simone');
    d.talk('hank', 'lune', { confidence: true });
    await d.night();
    expect(req?.system).toContain('Writing for the Forum');
    expect(req?.system).toContain(FORMAT.masthead);
    expect(req?.system).not.toMatch(/<record nonce="[a-z0-9]{16}"/);
    expect(req?.user).toMatch(/<record nonce="[a-z0-9]{16}" source="system:what passed"/);
    expect(req?.user).toContain('hank and simone, talk 1.');
    expect(req?.user).not.toContain('talk 2'); // the confidence
  });

  it('players get the last 7 days, newest first, and when they last looked', async () => {
    const d = desk();
    await d.night();
    d.clock.advance(24 * H);
    await d.night();
    const first = d.forum.forPlayer('p1');
    expect(first.lastVisit).toBeNull();
    expect(first.items.map((i) => i.date)).toEqual([...first.items.map((i) => i.date)].sort().reverse());
    expect(first.items).toHaveLength(2);
    d.clock.advance(8 * 24 * H);
    const later = d.forum.forPlayer('p1');
    expect(later.lastVisit).toBe(d.clock.now() - 8 * 24 * H);
    expect(later.items).toEqual([]);
  });
});

describe('in the town', () => {
  it('a player gets The Forum after welcome, and the night prints an edition', async () => {
    const t = makeTown({ mode: 'mock' });
    t.join('Kip');
    const forum = t.sent
      .map((s) => s.m)
      .find((m): m is Extract<ServerMessage, { type: 'forum' }> => m.type === 'forum');
    expect(forum).toMatchObject({
      masthead: FORMAT.masthead,
      tagline: FORMAT.tagline,
      lastVisit: null,
      items: [],
    });
    t.clock.advance(10 * H + 30 * 60_000); // 03:30
    t.core.tick();
    await t.core.jobs.runDue();
    expect(t.sql.all('SELECT kind FROM forum_items')).toHaveLength(1);
  });
});

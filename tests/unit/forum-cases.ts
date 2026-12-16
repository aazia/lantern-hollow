// Recorded Forum editions (7b-3): Bernardo writes from a fixed night's material, so a prompt or voice change shows
// up as missing recordings. Recorded with tools/sim/forum-editions.ts (record), replayed for free by
// tests/unit/forum-replay.test.ts. Shared, so both build exactly the same prompts.
import { manualClock } from '../../src/sim/clock.ts';
import { edition, type PrintItem } from '../../src/sim/forum.ts';
import { createRng } from '../../src/sim/rng.ts';
import { TownDirector } from '../../server/core/director.ts';
import { FOUNDERS, ForumDesk } from '../../server/core/forum.ts';
import { MemoryStore } from '../../server/core/memory.ts';
import type { Llm } from '../../server/llm/llm.ts';
import { migrate } from '../../server/migrations/index.ts';
import type { Sql } from '../../server/sql.ts';

/** 03:30 in New York, 2026-12-17: fixed, so prompts (and recording keys) never change by themselves. */
export const EDITION_AT = Date.parse('2026-12-17T08:30:00Z');

interface Talk {
  a: string;
  b: string;
  summary: string;
  notable: number;
  delta: number;
}

export interface EditionCase {
  id: string;
  talks: Talk[];
  rumours: { by: string; about: string[]; text: string }[];
}

export const EDITION_CASES: readonly EditionCase[] = [
  {
    id: 'busy',
    talks: [
      {
        a: 'hank',
        b: 'simone',
        summary:
          "Hank objected that Simone's river story made the water sound gentler than it is. Simone said he only sees the rocks. It ended cold.",
        notable: 2,
        delta: -3,
      },
      {
        a: 'bagel',
        b: 'bernardo',
        summary:
          'Bagel came to Bernardo at dusk to apologise for calling his notice cowardly at the fire. Bernardo admitted he had softened it, and offered Bagel stew.',
        notable: 2,
        delta: 3,
      },
      {
        a: 'augie',
        b: 'lune',
        summary:
          'Augie showed Lune the pinhole tent where the river lands upside down on the back wall. Lune stayed until dark.',
        notable: 2,
        delta: 2,
      },
    ],
    rumours: [
      {
        by: 'simone',
        about: ['hank'],
        text: 'Hank was seen moving his traps up the bank before anyone said rain.',
      },
    ],
  },
  {
    id: 'thin',
    talks: [
      {
        a: 'hank',
        b: 'bagel',
        summary:
          'Hank and Bagel watched the river rise and argued, mildly, about whether Thoreau is enough reading for a life.',
        notable: 2,
        delta: 1,
      },
    ],
    rumours: [],
  },
];

/** Write one case's edition (the job's `run`, then code's checks). Needs a fresh SQL per case. */
export async function runEdition(
  c: EditionCase,
  llm: Llm,
  sql: Sql,
): Promise<{ items: PrintItem[]; cut: string[]; wrote: boolean }> {
  migrate(sql);
  const clock = manualClock(EDITION_AT);
  const rng = createRng(`edition:${c.id}`);
  const memory = new MemoryStore(sql, clock, rng);
  const director = new TownDirector({ sql, clock, seed: 'cases', bond: () => 0, log: () => {} });
  const desk = new ForumDesk({
    sql,
    clock,
    llm,
    director,
    seed: 'cases',
    playerNames: () => ['Kip', 'Wren'],
    log: () => {},
  });
  c.talks.forEach((t, i) => {
    const at = EDITION_AT - (6 - i) * 3_600_000;
    const ep = memory.recordEpisode({
      kind: 'npc_talk',
      startedAt: at,
      endedAt: at,
      place: null,
      people: [t.a, t.b].map((id) => ({ kind: 'npc' as const, id, name: id })),
      summary: t.summary,
      topics: [],
      notable: t.notable,
      taint: false,
    });
    memory.nudgeBond(t.a, { kind: 'npc', id: t.b }, t.delta, 'talk', ep);
    sql.run(
      'INSERT INTO npc_talks (id, a, b, reason, at, episode_id, ambient, confidence, heard_by, notable) VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?)',
      `talk_${c.id}_${i + 1}`,
      t.a,
      t.b,
      'news',
      at,
      ep,
      t.notable,
    );
  });
  c.rumours.forEach((r, i) =>
    sql.run(
      'INSERT INTO gossip (id, by_npc, about, text, talk_id, taint, at) VALUES (?, ?, ?, ?, NULL, 0, ?)',
      `gos_${c.id}_${i + 1}`,
      r.by,
      JSON.stringify(r.about),
      r.text,
      EDITION_AT - 2 * 3_600_000,
    ),
  );
  const w = await desk.handler().run({ dayKey: '2026-12-17' }, {} as never);
  const { items, cut } = edition(
    w.out,
    new Map(w.sources),
    FOUNDERS,
    ['Kip', 'Wren'],
    FOUNDERS.find((n) => n.id === 'bernardo')!,
    rng,
  );
  return { items, cut, wrote: w.out !== null };
}

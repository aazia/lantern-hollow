// Recorded NPC–NPC talk cases (7b-2): one real talk per reason, between founders, in a fixed world, so a prompt or
// voice change shows up as missing recordings. Recorded with tools/sim/npc-talks.ts (record), replayed for free by
// tests/unit/npc-talk-replay.test.ts. Shared, so both build exactly the same prompts.
import { readFileSync } from 'node:fs';
import { loadCast, type Npc } from '../../src/sim/cast.ts';
import { manualClock } from '../../src/sim/clock.ts';
import type { TalkReason } from '../../src/sim/director.ts';
import { createRng } from '../../src/sim/rng.ts';
import { MemoryStore } from '../../server/core/memory.ts';
import { Mind } from '../../server/core/mind.ts';
import { NpcTalks, type TalkResult } from '../../server/core/npc-talk.ts';
import { Outbox } from '../../server/core/net.ts';
import type { Llm } from '../../server/llm/llm.ts';
import { migrate } from '../../server/migrations/index.ts';
import type { Sql } from '../../server/sql.ts';

/** 20:30 in New York, 2026-12-16: fixed, so prompts (and recording keys) never change by themselves. */
export const CASES_AT = Date.parse('2026-12-17T01:30:00Z');

export interface TalkCase {
  id: string;
  a: string;
  b: string;
  reason: TalkReason;
  /** How a feels about b, and b about a, before the talk. */
  bonds?: [number, number];
  /** A past talk between them (its summary), so "last time" reaches the prompt. */
  before?: string;
}

export const TALK_CASES: readonly TalkCase[] = [
  {
    id: 'tension',
    a: 'hank',
    b: 'simone',
    reason: 'tension',
    bonds: [-30, -25],
    before:
      'Hank told Simone her stories make the river sound tamer than it is; Simone said he had no ear for a good lie.',
  },
  {
    id: 'repair',
    a: 'bagel',
    b: 'bernardo',
    reason: 'repair',
    bonds: [-15, -20],
    before:
      "Bagel called Bernardo's last notice cowardly in front of the fire; Bernardo said nothing and left early.",
  },
  { id: 'confidence', a: 'lune', b: 'simone', reason: 'confidence', bonds: [55, 60] },
  { id: 'news', a: 'augie', b: 'bernardo', reason: 'news', bonds: [10, 5] },
  { id: 'catch-up', a: 'hank', b: 'bagel', reason: 'catch-up' },
  { id: 'gossip', a: 'simone', b: 'bagel', reason: 'news', bonds: [20, 15] },
];

const json = (f: string): unknown => JSON.parse(readFileSync(`content/cast/${f}`, 'utf8'));
export const FOUNDER_CAST: Npc[] = loadCast(
  ['augie', 'bagel', 'bernardo', 'hank', 'lune', 'simone'].map((id) => ({
    cast: json(`${id}.json`),
    voice: json(`${id}.voice.json`),
  })),
);

/** Run one case's AI call (the job's `run`, no effects). Needs a SQL with the migrations, fresh per case. */
export async function runCase(c: TalkCase, llm: Llm, sql: Sql): Promise<TalkResult> {
  migrate(sql);
  const clock = manualClock(CASES_AT);
  const rng = createRng(`cases:${c.id}`);
  const memory = new MemoryStore(sql, clock, rng);
  const minds = new Map(FOUNDER_CAST.map((n) => [n.id, new Mind(sql, clock, rng, n)]));
  if (c.bonds) {
    memory.nudgeBond(c.a, { kind: 'npc', id: c.b }, c.bonds[0], 'before', null);
    memory.nudgeBond(c.b, { kind: 'npc', id: c.a }, c.bonds[1], 'before', null);
  }
  if (c.before)
    memory.recordEpisode({
      kind: 'npc_talk',
      startedAt: CASES_AT - 86_400_000,
      endedAt: CASES_AT - 86_400_000,
      place: null,
      people: [c.a, c.b].map((id) => ({ kind: 'npc' as const, id, name: id })),
      summary: c.before,
      topics: [],
      notable: 2,
      taint: false,
    });
  const talks = new NpcTalks({
    sql,
    clock,
    outbox: new Outbox(sql, { deliver: () => {}, connected: () => [] }),
    seed: 'cases',
    log: () => {},
    ai: {
      llm,
      memory,
      cast: () => FOUNDER_CAST,
      mind: (id) => minds.get(id),
      where: () => ({ npcs: [], players: [] }),
      playerNames: () => ['Kip', 'Wren'],
    },
  });
  return talks
    .handler()
    .run({ a: c.a, b: c.b, reason: c.reason, nearPlayers: true, at: CASES_AT }, {} as never);
}

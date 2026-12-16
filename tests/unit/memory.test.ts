// Memory that lasts (living-npcs.md §14.2): dates in the NPC's terms, ranking, episodes, notes and facts, bonds,
// and the after-conversation job. "Each of them remembers what you said last Tuesday."
import { describe, expect, it } from 'vitest';
import { MemoryStore, type Person, type SummariseJob } from '../../server/core/memory.ts';
import type { JobRow } from '../../server/core/jobs.ts';
import { EpisodeOutput, MEMORY_LIMITS, rankMemories, whenSaid } from '../../src/sim/memory.ts';
import { createRng } from '../../src/sim/rng.ts';
import { makeTown, reply, T0, type Script } from './harness.ts';

const DAY = 86_400_000;
const HANK: Person = { kind: 'npc', id: 'hank', name: 'Hank' };
const SIMONE: Person = { kind: 'npc', id: 'simone', name: 'Simone' };
const KIP: Person = { kind: 'player', id: 'p_kip', name: 'Kip' };
const JOB: JobRow = { id: 'j', kind: 'episode', payload: '', priority: 0, attempts: 0 };

const episode = (o: Record<string, unknown> = {}): Record<string, unknown> => ({
  summary:
    'Kip told Hank he works nights at the mill and misses the sun; Hank offered to show him the dawn trail.',
  topics: ['work', 'sleep'],
  notable: 1,
  notes: 'Kip works nights at the mill. Quiet, curious about tracking.',
  facts: [{ text: 'he works nights at the mill', importance: 7 }],
  memories: [
    {
      text: 'Kip misses the sun; I said I would show him the dawn trail.',
      importance: 5,
      tags: ['Kip', 'dawn'],
    },
  ],
  ...o,
});

function setup(script?: Script) {
  const t = makeTown({ script: script ?? (async () => reply(episode())) });
  const mem = new MemoryStore(t.sql, t.clock, createRng('memory-test'));
  let n = 0;
  const line = (who: Person, text: string) => {
    t.clock.advance(1_000);
    t.sql.run(
      'INSERT INTO lines (id, npc_id, player_id, source, speaker_id, speaker_name, kind, taint, flagged, text, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)',
      `l${n++}`,
      HANK.id,
      KIP.id,
      who.kind === 'player' ? 'player' : 'npc',
      who.id,
      who.name,
      'said',
      who.kind === 'player' ? 1 : 0,
      text,
      t.clock.now(),
    );
  };
  const talkJob = (from: number): SummariseJob => ({
    npc: HANK,
    player: KIP,
    from,
    to: t.clock.now(),
    place: 'by the river',
  });
  return { ...t, mem, line, talkJob };
}

describe('when, in the NPC’s terms (New York days)', () => {
  // T0 is Tuesday 15 December 2026, 17:00 in New York.
  it('today, yesterday, this week, last week, and a date', () => {
    expect(whenSaid(T0, T0 + 3_600_000)).toBe('earlier today');
    expect(whenSaid(T0, T0 + DAY)).toBe('yesterday');
    expect(whenSaid(T0, T0 + 3 * DAY)).toBe('on Tuesday');
    expect(whenSaid(T0, T0 + 8 * DAY)).toBe('last week, on Tuesday');
    expect(whenSaid(T0, T0 + 20 * DAY)).toBe('on 15 December');
  });
  it('counts calendar days in New York, not 24-hour spans', () => {
    const lateTuesday = Date.UTC(2026, 11, 16, 4, 30); // 23:30 Tuesday in New York
    expect(whenSaid(lateTuesday, lateTuesday + 3_600_000)).toBe('yesterday');
  });
});

describe('memory ranking (recency × importance × relevance)', () => {
  it('a relevant memory beats a slightly newer unrelated one', () => {
    const ms = [
      { id: 'a', text: 'Simone talked about her roses', tags: ['Simone'], importance: 5, at: T0 },
      {
        id: 'b',
        text: 'Kip asked about tracking deer',
        tags: ['Kip', 'tracking'],
        importance: 5,
        at: T0 - DAY / 4,
      },
    ];
    expect(rankMemories(ms, 'teach me tracking?', T0, 1)[0]?.id).toBe('b');
    expect(rankMemories(ms, 'hello', T0, 1)[0]?.id).toBe('a');
  });
});

describe('the episode schema', () => {
  it('is strict: a judgement or delta cannot ride along', () => {
    expect(EpisodeOutput.safeParse(episode()).success).toBe(true);
    expect(EpisodeOutput.safeParse({ ...episode(), friendship: 5 }).success).toBe(false);
    expect(EpisodeOutput.safeParse(episode({ notable: 4 })).success).toBe(false);
  });
});

describe('what you said last Tuesday', () => {
  it('a conversation becomes an episode, notes and a dated fact, recalled three days later', async () => {
    const t = setup();
    const from = t.clock.now();
    t.line(KIP, "I work nights at the mill, I haven't seen the sun in weeks.");
    t.line(HANK, 'Then come walk the dawn trail with me after your shift.');
    const h = t.mem.summariseHandler(t.llm);
    const job = t.talkJob(from);
    t.mem.summariseHandler(t.llm).apply(await h.run(job, JOB), job);

    // The call: neutral-record system prompt, the conversation as nonce records.
    const req = t.calls.at(-1);
    expect(req?.system).toContain('plain third person');
    expect(req?.user).toContain('this was their first conversation');
    expect(req?.user).toMatch(/<record[^>]*>[\s\S]*work nights at the mill/);

    t.clock.advance(3 * DAY);
    const ctx = t.mem.context(HANK, KIP).map((r) => r.text);
    expect(ctx).toEqual([
      'What I know about Kip: Kip works nights at the mill. Quiet, curious about tracking.',
      'Kip told me on Tuesday: he works nights at the mill',
      expect.stringMatching(/^When we talked on Tuesday, by the river: Kip told Hank he works nights/),
    ]);
    expect(t.mem.context(HANK, KIP).every((r) => r.taint)).toBe(true);
    const mem = t.sql.one<{ tags: string; episode_id: string }>(
      "SELECT tags, episode_id FROM npc_memories WHERE npc_id = 'hank'",
    );
    expect(JSON.parse(mem?.tags ?? '[]')).toEqual(['Kip', 'dawn']);
    expect(mem?.episode_id).toMatch(/^ep_/);
  });

  it('the second conversation sends the old notes back, so they are rewritten, not lost', async () => {
    const t = setup();
    let from = t.clock.now();
    t.line(KIP, 'I work nights.');
    const h = t.mem.summariseHandler(t.llm);
    let job = t.talkJob(from);
    h.apply(await h.run(job, JOB), job);
    t.clock.advance(DAY);
    from = t.clock.now();
    t.line(KIP, 'I quit the mill!');
    job = t.talkJob(from);
    h.apply(await h.run(job, JOB), job);
    expect(t.calls.at(-1)?.user).toMatch(
      /notes on Kip before this conversation:[\s\S]*works nights at the mill/,
    );
    expect(t.mem.episodesTogether(HANK, KIP)).toHaveLength(2);
  });

  it('with no model, it still remembers that they talked, and when (no summary, no notes)', async () => {
    const t = setup(async () => reply('not json'));
    const from = t.clock.now();
    t.line(KIP, 'Hello Hank.');
    const h = t.mem.summariseHandler(t.llm);
    const job = t.talkJob(from);
    await expect(h.run(job, JOB)).rejects.toThrow(/episode/);
    h.fallback(job, 'invalid');
    t.clock.advance(DAY);
    expect(t.mem.context(HANK, KIP).map((r) => r.text)).toEqual([
      'When we talked yesterday, by the river: Kip and Hank talked.',
    ]);
    expect(t.mem.notes(HANK.id, KIP.id)).toBeNull();
  });

  it('nothing said (care turns are never stored as lines): no call, no episode', async () => {
    const t = setup();
    const h = t.mem.summariseHandler(t.llm);
    const job = t.talkJob(t.clock.now());
    h.apply(await h.run(job, JOB), job);
    expect(t.calls).toHaveLength(0);
    expect(t.mem.episodesTogether(HANK, KIP)).toHaveLength(0);
  });

  it('keeps only the most important facts per player', async () => {
    const facts = Array.from({ length: 4 }, (_, i) => ({ text: `fact ${i}`, importance: i + 1 }));
    const t = setup(async () => reply(episode({ facts })));
    const h = t.mem.summariseHandler(t.llm);
    for (let k = 0; k < 4; k++) {
      const from = t.clock.now();
      t.line(KIP, `talk ${k}`);
      const job = t.talkJob(from);
      h.apply(await h.run(job, JOB), job);
    }
    const n = t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM npc_player_facts')?.n;
    expect(n).toBe(MEMORY_LIMITS.factsPerPlayer);
    expect(t.mem.facts(HANK.id, KIP.id, 1)[0]?.importance).toBe(4);
  });
});

describe('bonds (friendship now, NPC–NPC affinity in P10)', () => {
  it('player friendship stays within 0–100 and every move keeps its reason', () => {
    const t = setup();
    expect(t.mem.nudgeBond('hank', KIP, -5, 'rude', null)).toBe(0);
    expect(t.mem.nudgeBond('hank', KIP, 60, 'helped with the trap', null)).toBe(60);
    expect(t.mem.nudgeBond('hank', KIP, 60, 'saved his rabbit', null)).toBe(100);
    expect(t.mem.bondEvents('hank', KIP).map((e) => [e.delta, e.reason])).toEqual([
      [40, 'saved his rabbit'],
      [60, 'helped with the trap'],
      [0, 'rude'],
    ]);
  });
  it('NPCs can fall out (negative affinity) and the Chronicle can find the notable episode', () => {
    const t = setup();
    const ep = t.mem.recordEpisode({
      kind: 'npc_talk',
      startedAt: t.clock.now(),
      endedAt: t.clock.now() + 60_000,
      place: 'at the market',
      people: [HANK, SIMONE],
      summary: 'Hank and Simone argued over what Bagel said about work; Simone walked off.',
      topics: ['work'],
      notable: 3,
      taint: false,
    });
    expect(t.mem.nudgeBond('simone', HANK, -30, 'he sided with Bagel', ep)).toBe(-30);
    expect(t.mem.episodesTogether(HANK, SIMONE)[0]?.id).toBe(ep);
    expect(t.mem.notableSince(T0 - 1).map((e) => e.id)).toEqual([ep]);
  });
});

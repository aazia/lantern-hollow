// The recorded NPC–NPC talk cases (tests/unit/npc-talk-cases.ts), replayed for free: every case must have its
// recording and pass code's checks. A prompt or voice change shows up here as a missing recording: re-record with
// `npx tsx tools/sim/npc-talks.ts --llm record` (about $0.012).
import { describe, expect, it } from 'vitest';
import { manualClock } from '../../src/sim/clock.ts';
import { Llm } from '../../server/llm/llm.ts';
import { fsFixtures } from '../../tools/sim/fs-fixtures.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { NPC_TALK } from '../../src/sim/config.ts';
import { sentences } from '../../src/sim/forum.ts';
import { median, wordCount } from '../../src/sim/npcTalk.ts';
import { CASES_AT, runCase, TALK_CASES } from './npc-talk-cases.ts';

describe('recorded NPC–NPC talks', () => {
  for (const c of TALK_CASES)
    it(`${c.id}: ${c.a} and ${c.b} (${c.reason})`, async () => {
      const sql = nodeSql();
      const llm = new Llm({
        sql,
        clock: manualClock(CASES_AT),
        mode: 'replay',
        fixtures: fsFixtures('tests/fixtures/llm'),
      });
      const r = await runCase(c, llm, sql);
      expect(r).toMatchObject({ kind: 'ai' });
      if (r.kind !== 'ai') return;
      expect(new Set(r.talk.lines.map((l) => l.by))).toEqual(new Set([c.a, c.b]));
      const net = r.talk.bond.aToB + r.talk.bond.bToA;
      if (c.reason === 'tension') expect(net).toBeLessThanOrEqual(0);
      if (c.reason === 'confidence') expect(net).toBeGreaterThanOrEqual(0);
      // A repair can stall (the model's own judgement), but it mustn't turn into a fight.
      if (c.reason === 'repair') expect(net).toBeGreaterThanOrEqual(-NPC_TALK.maxBondDelta / 2);
    });

  it('across all cases, lines are short, mostly one or two sentences (chatter-rules §6)', async () => {
    const lines: string[] = [];
    for (const c of TALK_CASES) {
      const sql = nodeSql();
      const llm = new Llm({
        sql,
        clock: manualClock(CASES_AT),
        mode: 'replay',
        fixtures: fsFixtures('tests/fixtures/llm'),
      });
      const r = await runCase(c, llm, sql);
      if (r.kind === 'ai') lines.push(...r.talk.lines.map((l) => l.text));
    }
    expect(median(lines.map(wordCount))).toBeLessThanOrEqual(NPC_TALK.chatter.medianWords);
    // Two quick fragments are one chat turn, never more (chatter-rules §4, §6; the validator refuses three).
    expect(lines.every((t) => sentences(t) <= NPC_TALK.chatter.maxSentences)).toBe(true);
  });
});

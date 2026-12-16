// `record-missing` (PM, after a re-record that re-called every case): what already has a fixture is replayed for
// free; only what's missing calls the model, and it's saved.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Llm } from '../../server/llm/llm.ts';
import { migrate } from '../../server/migrations/index.ts';
import type { Transport, TransportRequest } from '../../server/llm/types.ts';
import { manualClock } from '../../src/sim/clock.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { memoryFixtures, reply, T0 } from './harness.ts';

const Out = z.object({ say: z.string() });

describe('record-missing', () => {
  it('replays recorded keys at no cost and calls the model only for missing ones', async () => {
    const fixtures = memoryFixtures();
    const calls: TransportRequest[] = [];
    const transport: Transport = {
      complete: async (req) => {
        calls.push(req);
        return reply({ say: `fresh ${req.user}` });
      },
    };
    const make = (mode: 'record' | 'record-missing') => {
      const sql = nodeSql();
      migrate(sql);
      return new Llm({ sql, clock: manualClock(T0), mode, transport, fixtures });
    };
    const ask = (llm: Llm, user: string) =>
      llm.call({ job: 'dialogue', system: 's', user, schema: Out, priority: 0, mock: () => ({ say: '' }) });

    const first = await ask(make('record'), 'a');
    expect(calls).toHaveLength(1);

    const llm = make('record-missing');
    const again = await ask(llm, 'a');
    const fresh = await ask(llm, 'b');
    expect(calls).toHaveLength(2); // only "b" called the model
    expect(again.ok && again.value.say).toBe(first.ok && first.value.say);
    expect(again.ok && again.costUsd).toBe(0);
    expect(fresh.ok && fresh.costUsd).toBeGreaterThan(0);
    expect(fixtures.map.size).toBe(2); // "b" was saved
  });
});

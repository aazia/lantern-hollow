// The recorded Forum editions (tests/unit/forum-cases.ts), replayed for free: each must have its recording and print
// at least one sourced item through code's checks. A prompt or voice change shows up here as a missing recording:
// re-record with `npx tsx tools/sim/forum-editions.ts --llm record` (about $0.004).
import { describe, expect, it } from 'vitest';
import { manualClock } from '../../src/sim/clock.ts';
import { FORMAT } from '../../src/sim/forum.ts';
import { Llm } from '../../server/llm/llm.ts';
import { fsFixtures } from '../../tools/sim/fs-fixtures.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { EDITION_AT, EDITION_CASES, runEdition } from './forum-cases.ts';

describe('recorded Forum editions', () => {
  for (const c of EDITION_CASES)
    it(c.id, async () => {
      const sql = nodeSql();
      const llm = new Llm({
        sql,
        clock: manualClock(EDITION_AT),
        mode: 'replay',
        fixtures: fsFixtures('tests/fixtures/llm'),
      });
      const r = await runEdition(c, llm, sql);
      expect(r.wrote).toBe(true);
      expect(r.items.some((i) => i.sources.length > 0)).toBe(true);
      expect(r.items.length).toBeLessThanOrEqual(FORMAT.edition.maxItems);
    });
});

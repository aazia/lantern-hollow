// Record or replay the Forum edition cases (tests/unit/forum-cases.ts, 7b-3) and write them to
// reports/forum-editions-<mode>.md for reading.
//   npx tsx tools/sim/forum-editions.ts [--llm replay|record]
// replay (default, free) reads tests/fixtures/llm; record needs ANTHROPIC_API_KEY (about $0.004 for the two).
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { manualClock } from '../../src/sim/clock.ts';
import { anthropicTransport } from '../../server/llm/anthropic.ts';
import { Llm } from '../../server/llm/llm.ts';
import type { LlmMode } from '../../server/llm/types.ts';
import { EDITION_AT, EDITION_CASES, runEdition } from '../../tests/unit/forum-cases.ts';
import { fsFixtures } from './fs-fixtures.ts';
import { nodeSql } from './node-sql.ts';

const { values: a } = parseArgs({ options: { llm: { type: 'string', default: 'replay' } } });
const mode = a.llm as LlmMode;
if (!['replay', 'record', 'record-missing'].includes(mode))
  throw new Error('--llm must be replay|record|record-missing');
const apiKey = process.env.ANTHROPIC_API_KEY;
if (mode !== 'replay' && !apiKey) throw new Error('--llm record needs ANTHROPIC_API_KEY');

const parts: string[] = [];
let usd = 0;
let ok = 0;
for (const c of EDITION_CASES) {
  const sql = nodeSql();
  const llm = new Llm({
    sql,
    clock: manualClock(EDITION_AT),
    mode,
    ...(apiKey && mode !== 'replay' && { transport: anthropicTransport(apiKey) }),
    fixtures: fsFixtures('tests/fixtures/llm'),
  });
  const r = await runEdition(c, llm, sql);
  usd += llm.spentToday();
  if (r.wrote && r.items.some((i) => i.sources.length > 0)) ok++;
  parts.push(
    [
      `## ${c.id}${r.wrote ? '' : ' (no answer from the model)'}`,
      '',
      ...r.items.map(
        (i) =>
          `- **${i.headline}** (${i.kind}, ${i.byline}) ${i.body}${i.ps ? ` P.S. ${i.ps}` : ''} _[${i.sources.join(', ')}]_`,
      ),
      ...(r.cut.length ? ['', `Cut by code: ${r.cut.join('; ')}`] : []),
    ].join('\n'),
  );
}
const md = `# Forum edition cases (${mode})\n\n- ${ok}/${EDITION_CASES.length} written by the model with at least one sourced item. Cost: $${usd.toFixed(4)}.\n\n${parts.join('\n\n')}\n`;
await mkdir('reports', { recursive: true });
await writeFile(`reports/forum-editions-${mode}.md`, md);
console.log(md.split('\n').slice(0, 3).join('\n'));
if (ok < EDITION_CASES.length) process.exitCode = 1;

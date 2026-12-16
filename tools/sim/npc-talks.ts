// Record or replay the NPC–NPC talk cases (tests/unit/npc-talk-cases.ts, 7b-2) and write the transcripts to
// reports/npc-talks-<mode>.md for reading.
//   npx tsx tools/sim/npc-talks.ts [--llm replay|record] [--case <id>]
// replay (default, free) reads tests/fixtures/llm; record needs ANTHROPIC_API_KEY (about $0.012 for the six).
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { manualClock } from '../../src/sim/clock.ts';
import { anthropicTransport } from '../../server/llm/anthropic.ts';
import { Llm } from '../../server/llm/llm.ts';
import type { LlmMode } from '../../server/llm/types.ts';
import { CASES_AT, FOUNDER_CAST, runCase, TALK_CASES } from '../../tests/unit/npc-talk-cases.ts';
import { fsFixtures } from './fs-fixtures.ts';
import { nodeSql } from './node-sql.ts';

const { values: a } = parseArgs({
  options: { llm: { type: 'string', default: 'replay' }, case: { type: 'string' } },
});
const CASES = a.case ? TALK_CASES.filter((c) => c.id === a.case) : TALK_CASES;
if (CASES.length === 0) throw new Error(`no case ${a.case}`);
const mode = a.llm as LlmMode;
if (!['replay', 'record', 'record-missing'].includes(mode))
  throw new Error('--llm must be replay|record|record-missing');
const apiKey = process.env.ANTHROPIC_API_KEY;
if (mode !== 'replay' && !apiKey) throw new Error('--llm record needs ANTHROPIC_API_KEY');

const name = (id: string) => FOUNDER_CAST.find((n) => n.id === id)?.name.split(' ')[0] ?? id;
const parts: string[] = [];
let usd = 0;
let ok = 0;
for (const c of CASES) {
  const sql = nodeSql();
  const llm = new Llm({
    sql,
    clock: manualClock(CASES_AT),
    mode,
    ...(apiKey && mode !== 'replay' && { transport: anthropicTransport(apiKey) }),
    fixtures: fsFixtures('tests/fixtures/llm'),
  });
  const r = await runCase(c, llm, sql);
  usd += llm.spentToday();
  const head = `## ${c.id}: ${name(c.a)} and ${name(c.b)} (${c.reason})`;
  if (r.kind === 'ai') {
    ok++;
    const t = r.talk;
    parts.push(
      [
        head,
        '',
        t.lines.map((l) => `> **${name(l.by)}:** ${l.text}`).join('\n>\n'),
        '',
        `- Summary: ${t.summary}`,
        `- Notable ${t.notable}; bond ${t.bond.aToB} / ${t.bond.bToA}; topics: ${t.topics.join(', ')}`,
        `- Thoughts: ${name(c.a)}: "${t.thoughts.a}" ${name(c.b)}: "${t.thoughts.b}"`,
        ...(t.rumour ? [`- Rumour: ${t.rumour}`] : []),
      ].join('\n'),
    );
  } else parts.push(`${head}\n\nNo talk: ${r.why}`);
}
const md = `# NPC–NPC talk cases (${mode})\n\n- ${ok}/${CASES.length} written by the model and passed code's checks. Cost: $${usd.toFixed(4)}.\n\n${parts.join('\n\n')}\n`;
await mkdir('reports', { recursive: true });
await writeFile(`reports/npc-talks-${mode}.md`, md);
console.log(md.split('\n').slice(0, 3).join('\n'));
if (ok < CASES.length) process.exitCode = 1;

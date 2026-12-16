// The blind voice-attribution test (living-npcs.md §14.9). The judge gets the lines without speakers plus every
// voice bible and guesses who said each; the key stays here. Target ≥ 85% per NPC.
//   npm run test:voice -- [--llm mock|replay|record|live] [--set content/cast/eval/voice-attribution.jsonl]
//                         [--key content/cast/eval/voice-attribution.key.json] [--check]
// mock (default) runs the pipeline with a stand-in judge and costs nothing; live and record need ANTHROPIC_API_KEY
// and cost about $0.10 a run; replay reads recorded answers from tests/fixtures/llm. --check exits 1 below target.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { fsFixtures } from '../../tools/sim/fs-fixtures.ts';
import { migrate } from '../../server/migrations/index.ts';
import { anthropicTransport } from '../../server/llm/anthropic.ts';
import { Llm } from '../../server/llm/llm.ts';
import type { LlmMode } from '../../server/llm/types.ts';
import { PRIORITY, SIM_CONFIG } from '../../src/sim/config.ts';
import {
  AttributionKey,
  checkAttributionSet,
  guessSchema,
  judgePrompt,
  parseAttributionSet,
  scoreAttribution,
  voiceReportMarkdown,
} from '../../src/sim/voiceEval.ts';

const { values: a } = parseArgs({
  options: {
    llm: { type: 'string', default: 'mock' },
    set: { type: 'string', default: 'content/cast/eval/voice-attribution.jsonl' },
    key: { type: 'string', default: 'content/cast/eval/voice-attribution.key.json' },
    bibles: { type: 'string', default: 'docs/design/voices' },
    check: { type: 'boolean', default: false },
  },
});
const mode = a.llm as LlmMode;
if (!['mock', 'replay', 'record', 'live'].includes(mode)) throw new Error('--llm must be mock|replay|record|live');

const lines = parseAttributionSet(await readFile(a.set, 'utf8'));
const key = AttributionKey.parse(JSON.parse(await readFile(a.key, 'utf8')));
const problems = checkAttributionSet(lines, key);
if (problems.length) throw new Error(`bad set:\n${problems.join('\n')}`);
const bibles = Object.fromEntries(
  await Promise.all(key.npcs.map(async (id) => [id, await readFile(`${a.bibles}/${id}.voice.md`, 'utf8')] as const)),
);

const sql = nodeSql();
migrate(sql);
const apiKey = process.env.ANTHROPIC_API_KEY;
const llm = new Llm({
  sql,
  clock: { now: () => Date.now() },
  mode,
  ...(apiKey && { transport: anthropicTransport(apiKey) }),
  fixtures: fsFixtures('tests/fixtures/llm'),
});

const { system, user } = judgePrompt(lines, bibles);
const r = await llm.call({
  job: 'eval',
  system,
  user,
  schema: guessSchema(key.npcs),
  priority: PRIORITY.live,
  // Mock: a stand-in that never sees the key (round-robin), so the pipeline runs end to end for free.
  mock: () => ({ guesses: lines.map((l, i) => ({ id: l.id, npc: key.npcs[i % key.npcs.length] ?? '' })) }),
});
if (!r.ok) {
  console.error(`The judge call failed: ${r.reason}${r.detail ? ` (${r.detail})` : ''}`);
  process.exit(2);
}

const report = scoreAttribution(r.value, key);
const md = voiceReportMarkdown(report, { set: a.set, model: SIM_CONFIG.models.eval, mode });
const out = `reports/voice-${new Date().toISOString().slice(0, 10)}-${mode}.md`;
await mkdir('reports', { recursive: true });
await writeFile(out, `${md}\n${mode === 'mock' ? '\n_Mock judge: pipeline check only, the scores mean nothing._\n' : ''}`);
console.log(md);
console.log(`\nReport written to ${out}${r.costUsd ? ` · cost $${r.costUsd.toFixed(4)}` : ''}`);
if (a.check && mode !== 'mock' && !report.pass) process.exit(1);

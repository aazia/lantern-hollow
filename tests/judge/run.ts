// test:judge (npcs.md §5.3): the real judge over the calibration cases. For each case the model gets a minimal
// NPC frame plus judgeSection(npc) (src/sim/prompts/judge.v3.ts), the exchange as nonce-tagged records (§15), and
// returns a DialogueTurn; we report scores outside their ranges, missing or extra flags, and deltas outside bands.
//   npm run test:judge -- [--llm mock|replay|record|live] [--npc bagel] [--check]
// mock (default) runs the pipeline with a stand-in judge and costs nothing; live and record need ANTHROPIC_API_KEY
// and cost about $0.12 for all 150 cases on the dialogue model; replay reads tests/fixtures/llm. --check exits 1 if
// a case lands out of range that isn't in tests/judge/baseline.json (the known misses from the last recorded run),
// so CI catches regressions; --write-baseline saves this run's misses as the new baseline (not in mock).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { fsFixtures } from '../../tools/sim/fs-fixtures.ts';
import { migrate } from '../../server/migrations/index.ts';
import { anthropicTransport } from '../../server/llm/anthropic.ts';
import { Llm } from '../../server/llm/llm.ts';
import type { LlmMode } from '../../server/llm/types.ts';
import { PRIORITY, SIM_CONFIG } from '../../src/sim/config.ts';
import { createRng } from '../../src/sim/rng.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from '../../src/sim/records.ts';
import { judgeSection } from '../../src/sim/prompts/judge.v3.ts';
import { friendshipDelta, rFor } from '../../src/sim/friendship.ts';
import { DialogueTurn, JUDGE_SCORES } from '../../shared/judge.ts';
import recognition from '../../content/cast/friendship/recognition.json' with { type: 'json' };
import { loadCases, UNLISTED, type CalibrationCase } from './cases.ts';

const { values: a } = parseArgs({
  options: {
    llm: { type: 'string', default: 'mock' },
    npc: { type: 'string' },
    check: { type: 'boolean', default: false },
    'write-baseline': { type: 'boolean', default: false },
  },
});
const mode = a.llm as LlmMode;
if (!['mock', 'replay', 'record', 'live'].includes(mode)) throw new Error('--llm must be mock|replay|record|live');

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
const rng = createRng('test-judge');

const system = (npc: string, c: CalibrationCase) =>
  [
    `You are ${npc}, a drifter in Lantern Hollow, talking with a settler. Stay in character.`,
    c.context ? `What you remember of this settler: ${c.context}` : 'This may be the first time you have really talked.',
    recordsRule(),
    judgeSection(npc, recognition),
    'Reply with JSON only: {"reply": string, "scores": {...}, "flags": [...], "reason": string, "topics": [...], "quote_used": null}.',
  ].join('\n\n');

const records = (c: CalibrationCase): TextRecord[] =>
  c.exchange.map((t, i) => ({
    id: `${c.id}-${i}`,
    source: t.who,
    speakerId: t.who === 'npc' ? c.npc : 'settler',
    speakerName: t.who === 'npc' ? c.npc : 'Settler',
    kind: 'said',
    taint: t.who === 'player',
    flagged: false,
    text: t.text,
  }));

interface Row {
  c: CalibrationCase;
  problems: string[];
  delta?: number;
}
const rows: Row[] = [];
let cost = 0;
for (const c of loadCases().filter((x) => !a.npc || x.npc === a.npc)) {
  const nonce = makeNonce(rng);
  const r = await llm.call({
    job: 'dialogue',
    system: system(c.npc, c),
    user: `The conversation so far (the last record is the settler's turn to judge):\n${renderRecords(records(c), nonce)}`,
    nonce,
    schema: DialogueTurn,
    priority: PRIORITY.live,
    // Mock: a flat middling judge, never shaped by the expectations. Pipeline check only.
    mock: () => ({
      reply: 'Hm.',
      scores: { relevance: 1, recognition: 1, continuity: 1, warmth: 1 } as const,
      flags: [],
      reason: 'It was fine.',
      topics: [],
      quote_used: null,
    }),
  });
  if (!r.ok) {
    rows.push({ c, problems: [`call failed: ${r.reason}${r.detail ? ` (${r.detail})` : ''}`] });
    continue;
  }
  cost += r.costUsd;
  const j = r.value;
  const problems: string[] = [];
  for (const k of JUDGE_SCORES) {
    const [lo, hi] = c.expect.scores[k] ?? UNLISTED;
    if (j.scores[k] < lo || j.scores[k] > hi) problems.push(`${k} ${j.scores[k]} (want ${lo}–${hi})`);
  }
  const want = new Set(c.expect.flags ?? []);
  for (const f of want) if (!j.flags.includes(f)) problems.push(`missing flag ${f}`);
  const allowed = new Set(c.expect.allowFlags ?? []);
  for (const f of j.flags) if (!want.has(f) && !allowed.has(f)) problems.push(`extra flag ${f}`);
  const { delta } = friendshipDelta(j, rFor(c.npc));
  const [dlo, dhi] = c.expect.delta;
  if (delta < dlo || delta > dhi) problems.push(`delta ${delta.toFixed(2)} (want ${dlo}…${dhi})`);
  rows.push({ c, problems, delta });
}

const off = rows.filter((r) => r.problems.length);
const npcs = [...new Set(rows.map((r) => r.c.npc))];
const md = [
  `# Judge calibration: ${off.length ? `${off.length} of ${rows.length} out of range` : `all ${rows.length} in range`}`,
  '',
  `Judge \`${SIM_CONFIG.models.dialogue}\` (${mode}), prompt judge.v3.${mode === 'mock' ? ' _Mock judge: pipeline check only, the results mean nothing._' : ''}`,
  '',
  '| NPC | In range |',
  '|---|---|',
  ...npcs.map((n) => {
    const mine = rows.filter((r) => r.c.npc === n);
    return `| ${n} | ${mine.length - mine.filter((r) => r.problems.length).length}/${mine.length} |`;
  }),
  '',
  ...(off.length
    ? ['## Out of range', '', ...off.map((r) => `- **${r.c.id}** (${r.c.category}): ${r.problems.join('; ')}`)]
    : []),
].join('\n');
const out = `reports/judge-${new Date().toISOString().slice(0, 10)}-${mode}.md`;
await mkdir('reports', { recursive: true });
await writeFile(out, `${md}\n`);
console.log(md);
console.log(`\nReport written to ${out}${cost ? ` · cost $${cost.toFixed(4)}` : ''}`);
const BASELINE = new URL('./baseline.json', import.meta.url);
if (mode !== 'mock' && a['write-baseline']) {
  await writeFile(BASELINE, `${JSON.stringify(off.map((r) => r.c.id).sort(), null, 2)}\n`);
  console.log(`Baseline: ${off.length} known misses written to tests/judge/baseline.json`);
}
if (a.check && mode !== 'mock') {
  const known = new Set(JSON.parse(await readFile(BASELINE, 'utf8').catch(() => '[]')) as string[]);
  const fresh = off.filter((r) => !known.has(r.c.id));
  const fixed = [...known].filter((id) => rows.some((r) => r.c.id === id && !r.problems.length));
  if (fixed.length) console.log(`Now in range (drop from the baseline): ${fixed.join(', ')}`);
  if (fresh.length) {
    console.error(`New misses (not in the baseline): ${fresh.map((r) => r.c.id).join(', ')}`);
    process.exit(1);
  }
}

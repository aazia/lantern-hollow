// test:talk (Azia's playtest, 2026-12-16; npcs.md §5.5g): one 10-turn conversation with the first NPC through the
// real turn (server/core/dialogue.ts), checked for what she noticed: a signature bit (Hank's rabbit, "keep your voice
// down") at most once, most replies ending with a question that follows the player, and no winding down while the
// player is still there. Writes the transcript to reports/.
//   npm run test:talk -- [--llm replay|record|live] [--check] [--npc <id>]   (default: the first NPC, Hank)
// replay (default, free, CI) reads tests/fixtures/llm; record/live need ANTHROPIC_API_KEY (about $0.02).
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { manualClock } from '../../src/sim/clock.ts';
import { CAST, FIRST_NPC } from '../../src/sim/cast.ts';
import { NPC_PROMPT_VERSION } from '../../src/sim/prompts/npc.v3.ts';
import { TownCore } from '../../server/core/town-core.ts';
import { anthropicTransport } from '../../server/llm/anthropic.ts';
import { Llm } from '../../server/llm/llm.ts';
import type { LlmMode } from '../../server/llm/types.ts';
import type { ServerMessage } from '../../shared/messages.ts';
import { fsFixtures } from './fs-fixtures.ts';
import { nodeSql } from './node-sql.ts';

const { values: a } = parseArgs({
  options: {
    llm: { type: 'string', default: 'replay' },
    check: { type: 'boolean', default: false },
    npc: { type: 'string' },
  },
});
const mode = a.llm as LlmMode;
const NPC = a.npc ? CAST.find((x) => x.id === a.npc) : FIRST_NPC;
if (!NPC) throw new Error(`--npc ${a.npc}: not in the cast (${CAST.map((x) => x.id).join(', ')})`);
if (!['replay', 'record', 'live'].includes(mode)) throw new Error('--llm must be replay|record|live');
const apiKey = process.env.ANTHROPIC_API_KEY;
if (mode !== 'replay' && !apiKey) throw new Error(`--llm ${mode} needs ANTHROPIC_API_KEY`);

const clock = manualClock(Date.parse('2026-12-16T01:30:00Z')); // 20:30 in New York: fixed, so replays match
const sql = nodeSql();
const sent: ServerMessage[] = [];
const online = new Set<string>();
const llm = new Llm({
  sql,
  clock,
  mode,
  ...(apiKey && mode !== 'replay' && { transport: anthropicTransport(apiKey) }),
  fixtures: fsFixtures('tests/fixtures/llm'),
});
const core = new TownCore({
  sql,
  clock,
  llm,
  worldName: 'talk-test',
  busy: {},
  tx: { deliver: (_to, m) => sent.push(m), connected: () => [...online] },
});

const { playerId } = core.connect('kip@test', 'Kip');
online.add(playerId);
const n = core.npcPose(NPC.id);
const pose = { x: n.x + 1, y: 0, z: n.z, rotY: 0 };
core.hello(playerId, 'Kip', pose, 0, true);
core.restore(playerId, 'Kip', pose);

// A newcomer who keeps the conversation going; nothing here invites a goodbye.
const PLAYER = [
  "Hi! I'm Kip, I only got here yesterday.",
  "I don't really know how to find food yet.",
  'What kind of things do you hunt?',
  'I tried to build a snare out of grass and it fell apart.',
  "Where would I find willow? I haven't seen any.",
  'Have you always lived out here on your own?',
  'Do you miss anything from before you arrived?',
  "That's sad. I miss my sister, actually.",
  'What do you do in the evenings, when you are not hunting?',
  "I'd like to read something. What would you recommend?",
];

const rows: { player: string; npc: string; fallback: boolean }[] = [];
for (const [i, text] of PLAYER.entries()) {
  clock.advance(25_000);
  const msgId = `talk-test-${i}`;
  await core.talk(playerId, { type: 'talk', v: 1, msgId, seqAck: 0, npcId: NPC.id, text });
  const say = sent.find(
    (m): m is Extract<ServerMessage, { type: 'npcSay' }> => m.type === 'npcSay' && m.replyTo === msgId,
  );
  rows.push({ player: text, npc: say?.text ?? '(no reply)', fallback: say?.fallback ?? true });
}

const all = rows.map((r) => r.npc).join(' ');
const count = (re: RegExp) => (all.match(re) ?? []).length;
// Azia's complaint: the same rabbit warning ("the rabbit's asleep, keep your voice down") again and again. Count
// sentences with the rabbit asleep or the hush; mentions of his pet in other ways are reported, not failed.
const sents = rows.flatMap((r) => r.npc.split(/(?<=[.!?])\s+/));
const rabbit = sents.filter(
  (x) => /rabbit/i.test(x) && /\b(asleep|sleep|sleeping|quiet|voice|wake|hush)/i.test(x),
).length;
const pet = sents.filter(
  (x) => /\b(my|a|the) rabbit\b(?! trail)|\brabbit['’]s\b|\brabbit who\b/i.test(x) && !/\btrail/i.test(x),
).length;
const hush = count(/\b(keep (your|it) voice down|keep it down|quiet(ly)?,? now|hush)\b/gi);
const questions = rows.filter((r) => /\?["”’)]*\s*$/.test(r.npc)).length;
const windDown = rows.filter((r) =>
  /\b(that['’]?ll do|go easy|off you go|get some (rest|sleep)|good ?night)\b/i.test(r.npc),
).length;
const fallbacks = rows.filter((r) => r.fallback).length;

const checks: [string, boolean][] = [
  ['the rabbit warning (asleep, keep quiet) at most once', rabbit <= 1],
  ['"keep your voice down" at most once', hush <= 1],
  ['most replies (7 of 10) end with a question', questions >= 7],
  ['no winding down while the player is there', windDown === 0],
  ['every turn answered by the model', fallbacks === 0],
];
const usd = sql.one<{ s: number | null }>('SELECT SUM(cost_usd) AS s FROM ledger')?.s ?? 0;
const md = `# test:talk: ten turns with ${NPC.name} (${mode})

- Prompt npc v${NPC_PROMPT_VERSION}. Rabbit warning: ${rabbit} (pet rabbit mentioned in ${pet} sentences); "keep your voice down": ${hush}; replies ending with a question: ${questions}/10; wind-downs: ${windDown}; fallbacks: ${fallbacks}. Cost: $${usd.toFixed(4)}.
${checks.map(([c, ok]) => `- ${ok ? '✅' : '❌'} ${c}`).join('\n')}

${rows.map((r) => `> **Kip:** ${r.player}\n> **${NPC.name.split(' ')[0]}:** ${r.npc}${r.fallback ? ' _(fallback)_' : ''}`).join('\n>\n')}
`;
await mkdir('reports', { recursive: true });
const out = NPC === FIRST_NPC ? `reports/talk-${mode}.md` : `reports/talk-${NPC.id}-${mode}.md`;
await writeFile(out, md);
console.log(md);
console.log(`Report written to ${out}`);
if (a.check && checks.some(([, ok]) => !ok)) process.exit(1);

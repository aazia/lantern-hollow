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
import { NPC_PROMPT_VERSION } from '../../src/sim/prompts/npc.v4.ts';
import { TownCore } from '../../server/core/town-core.ts';
import { adviceOnWhatIsOff } from '../../src/sim/in-game.ts';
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
if (!['replay', 'record', 'record-missing', 'live'].includes(mode))
  throw new Error('--llm must be replay|record|record-missing|live');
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

const kip = core.connect('kip@test', 'Kip', true);
if ('refused' in kip) throw new Error('refused');
const { playerId } = kip;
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
  // Time passes between turns, not before the first: Hank may be walking his route until the talk begins (#168).
  if (i > 0) clock.advance(25_000);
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
// Azia: "Hank says too much": one or two sentences most of the time (care turns don't happen in this script).
const sentenceCount = (t: string) => t.split(/(?<=[.!?…])["”’)]*\s+/).filter((x) => /\w/.test(x)).length;
const lengths = rows.map((r) => sentenceCount(r.npc));
// Length per voice, from characters' chatter rules (docs/design/voices/chatter-rules.md §5–§6, measured on ~200k real
// messages). All [DEFAULT, Azia to confirm]. Median words per reply, at most the voice's median + 3.
const VOICE_MEDIAN: Readonly<Record<string, number>> = {
  hank: 10,
  lune: 10,
  augie: 12,
  simone: 15,
  bernardo: 15,
  bagel: 20,
};
const words = rows.map((r) => r.npc.split(/\s+/).filter(Boolean).length);
const median = [...words].sort((x, y) => x - y)[Math.floor(words.length / 2)] ?? 0;
const target = VOICE_MEDIAN[NPC.id] ?? 15;
const over50 = words.filter((n) => n > 50).length;
const oneSentence = lengths.filter((n) => n === 1).length;
// Keeps it going: a question or a clear invitation in the last two sentences (backend2: lecturers count too).
const lastTwo = (t: string) =>
  t
    .split(/(?<=[.!?…])["”’)]*\s+/)
    .slice(-2)
    .join(' ');
const invites =
  /\?|\b(tell me|show me|come (find|by|see)|let me know|try it|have a go|sit (down|a while)?)\b/i;
const keepsGoing = rows.filter((r) => invites.test(lastTwo(r.npc))).length;
// Azia: "talk like real humans": no therapist or assistant phrases.
const THERAPIST =
  /\b(that sounds (really |so )?(hard|difficult|tough|painful)|i hear you|(that'?s|it'?s|your feelings are) (completely |totally )?valid|great question|what a (great|wonderful|profound) question|let me know if|i'?m here (for you|to help)|it'?s okay to feel|thank you for sharing|i appreciate you (sharing|telling)|how does that make you feel|as an ai|so you'?re saying|it sounds like you)\b/i;
const therapist = rows.filter((r) => THERAPIST.test(r.npc.replace(/[’‘]/g, "'"))).map((r) => r.npc);

const teaches = rows.flatMap((r) => adviceOnWhatIsOff(r.npc));

// Hard gates fail --check (CI). Style targets from the chatter rules are [DEFAULT, Azia to confirm]: reported with ⚠️
// until she confirms them (and the question rate, 3–6 in 10 proposed), then they move up into the hard gates.
const checks: [string, boolean][] = [
  ['the rabbit warning (asleep, keep quiet) at most once', rabbit <= 1],
  ['"keep your voice down" at most once', hush <= 1],
  ['no therapist or assistant phrases', therapist.length === 0],
  ['no winding down while the player is there', windDown === 0],
  ['every turn answered by the model', fallbacks === 0],
  [
    `no hunting, cooking or trade advice (they're off in v1)${teaches.length ? `: ${teaches.join(' / ')}` : ''}`,
    teaches.length === 0,
  ],
];
const targets: [string, boolean][] = [
  ['keeps it going: a question or invitation near the end in most replies (6 of 10)', keepsGoing >= 6],
  [`short: median words per reply at most ${target + 3} (this voice's ${target}, +3)`, median <= target + 3],
  ['at most 1 in 10 replies over 50 words', over50 <= 1],
  ['at least 5 in 10 replies are one sentence', oneSentence >= 5],
];
const usd = sql.one<{ s: number | null }>('SELECT SUM(cost_usd) AS s FROM ledger')?.s ?? 0;
const md = `# test:talk: ten turns with ${NPC.name} (${mode})

- Prompt npc v${NPC_PROMPT_VERSION}. Rabbit warning: ${rabbit} (pet rabbit mentioned in ${pet} sentences); "keep your voice down": ${hush}; replies ending with a question: ${questions}/10; keeps it going: ${keepsGoing}/10; sentences per reply: ${lengths.join(', ')} (mean ${(lengths.reduce((a, b) => a + b, 0) / lengths.length).toFixed(1)}); words per reply: ${words.join(', ')} (median ${median}, target ${target}; over 50: ${over50}); one-sentence replies: ${oneSentence}/10; therapist phrases: ${therapist.length}; wind-downs: ${windDown}; fallbacks: ${fallbacks}. Cost: $${usd.toFixed(4)}.
${checks.map(([c, ok]) => `- ${ok ? '✅' : '❌'} ${c}`).join('\n')}
${targets.map(([c, ok]) => `- ${ok ? '✅' : '⚠️'} ${c} (target, not yet a gate)`).join('\n')}

${rows.map((r) => `> **Kip:** ${r.player}\n> **${NPC.name.split(' ')[0]}:** ${r.npc}${r.fallback ? ' _(fallback)_' : ''}`).join('\n>\n')}
`;
await mkdir('reports', { recursive: true });
const out = NPC === FIRST_NPC ? `reports/talk-${mode}.md` : `reports/talk-${NPC.id}-${mode}.md`;
await writeFile(out, md);
console.log(md);
console.log(`Report written to ${out}`);
if (a.check && checks.some(([, ok]) => !ok)) process.exit(1);

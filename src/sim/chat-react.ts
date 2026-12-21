// NPCs overhear settlers' public chat and sometimes react (multiplayer.md §12, "NPCs overhear and react"). A cheap
// pass in code decides whether a line is worth an AI call at all; only then does the NPC decide, in one call, to
// ignore it (most of the time), walk over and chime in, or (part B) hide and eavesdrop. Pure: the server keeps the
// history and does the walking. Overhearing is a surprise: nothing in notices or frog text says NPCs listen.
import { z } from 'zod';
import type { Npc } from './cast.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from './records.ts';
import type { Rng } from './rng.ts';
import { npcSystem } from './prompts/npc.v4.ts';

/** [DEFAULT, Azia to confirm] all of these (PM, 2026-12-17). */
export const CHAT_REACT = {
  /** An NPC hears public chat said within this of it. */
  hearM: 8,
  /** The lines it weighs: said near there in the last two minutes, at most six. */
  windowMs: 120_000,
  maxLines: 6,
  /** At most one reaction per area this often (areas: within areaM of each other). */
  areaEveryMs: 20_000,
  areaM: 15,
  /** One NPC reacts at most this often. */
  npcCooldownMs: 15 * 60_000,
  /** The whole town: at most this many decision calls an hour. */
  perHour: 6,
  /** Never toward a settler in their first minutes in town (the welcome comes first). */
  newPlayerMs: 10 * 60_000,
  /** Worth a call at this score or more (below: nothing, no AI). */
  threshold: 3,
  weights: { name: 3, thinker: 2, interest: 1, known: 1 },
  /** Where it stands when it walks over. */
  standOffM: 2,
} as const;

export interface HeardLine {
  at: number;
  playerId: string;
  name: string;
  x: number;
  z: number;
  text: string;
}

const STOP = new Set([
  'about',
  'their',
  'there',
  'which',
  'would',
  'other',
  'things',
  'thing',
  'people',
  'being',
]);
const words = (s: string): string[] =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);

/** The words of a phrase that can match on their own: five letters or more, not filler. */
const keyWords = (phrase: string): string[] =>
  words(phrase.replace(/\([^)]*\)/g, ' ')).filter((w) => w.length >= 5 && !STOP.has(w));

/** A key word matches a chat word that starts with it (forage → foraging) or that it starts with (fungi → fungus). */
const matches = (key: string, said: readonly string[]): boolean =>
  said.some(
    (w) => w.length >= 4 && (w.startsWith(key) || key.startsWith(w.slice(0, Math.max(5, key.length - 2)))),
  );

/**
 * How much this talk is about things the NPC cares about: its name (a strong pull), its thinkers, its interests,
 * and names it knows from its own gossip and memories. Each counts once, however often it's said.
 */
export function interestScore(
  npc: Pick<Npc, 'name'> & { cast: { interests: readonly string[]; favouriteThinkers: readonly string[] } },
  lines: readonly Pick<HeardLine, 'text'>[],
  known: readonly string[] = [],
): number {
  const said = lines.flatMap((l) => words(l.text));
  const W = CHAT_REACT.weights;
  const first = words(npc.name)[0] ?? '';
  let score = first && said.includes(first) ? W.name : 0;
  for (const t of npc.cast.favouriteThinkers) {
    const surname = keyWords(t).at(-1);
    if (surname && matches(surname, said)) score += W.thinker;
  }
  for (const i of npc.cast.interests) if (keyWords(i).some((k) => matches(k, said))) score += W.interest;
  for (const k of known) {
    const w = words(k)[0];
    if (w && w.length >= 3 && said.includes(w)) score += W.known;
  }
  return score;
}

/** Was its name said? (an approach, in mock mode; and later, being caught eavesdropping). */
export const nameSaid = (npcName: string, text: string): boolean => {
  const first = words(npcName)[0];
  return !!first && words(text).includes(first);
};

export interface PastReaction {
  npcId: string;
  at: number;
  x: number;
  z: number;
}

/** The limits, from the reactions so far (any action, ignore included: each one was a call). */
export function reactionAllowed(
  past: readonly PastReaction[],
  npcId: string,
  where: { x: number; z: number },
  now: number,
): 'ok' | 'npc_cooldown' | 'area' | 'hourly' {
  const C = CHAT_REACT;
  if (past.some((p) => p.npcId === npcId && now - p.at < C.npcCooldownMs)) return 'npc_cooldown';
  if (past.some((p) => now - p.at < C.areaEveryMs && Math.hypot(p.x - where.x, p.z - where.z) <= C.areaM))
    return 'area';
  if (past.filter((p) => now - p.at < 3_600_000).length >= C.perHour) return 'hourly';
  return 'ok';
}

/** The NPC's decision (multiplayer.md §12). `line`: what it says if it approaches. `gossip`: its own paraphrase. */
export const OverhearOutput = z.object({
  action: z.enum(['ignore', 'approach', 'eavesdrop']),
  line: z.string().max(400).default(''),
  quote_used: z.string().nullable().optional(),
  juiciness: z.number().int().min(0).max(3).default(0),
  gossip: z.string().max(300).default(''),
});
export type OverhearOutput = z.infer<typeof OverhearOutput>;

const first = (n: Npc): string => n.name.split(' ')[0] ?? n.name;

/** The decision turn: the NPC's own system prompt, the lines it heard as records, and how to choose. */
export function buildOverhear(
  npc: Npc,
  lines: readonly HeardLine[],
  rng: Rng,
): { system: string; user: string; nonce: string } {
  const nonce = makeNonce(rng);
  const records: TextRecord[] = lines.map((l, i) => ({
    id: `h${i}`,
    source: 'player',
    speakerId: l.playerId,
    speakerName: l.name,
    kind: 'said',
    taint: true,
    flagged: false,
    text: l.text,
  }));
  const user = [
    `Records for this turn use nonce "${nonce}".`,
    `You're going about your day and overhear some settlers talking nearby. They aren't talking to you:\n${renderRecords(records, nonce)}`,
    [
      `Decide what ${first(npc)} does, in JSON:`,
      '- "action": "ignore" (most of the time: it isn\'t yours to join), "approach" (walk over and join in, only if',
      '  it truly touches something you care about, in your own way), or "eavesdrop" (stay out of sight and keep',
      "  listening: only if you're the nosy kind and the talk is juicy).",
      '- "line": if you approach, the one short line you say as you walk up, in your own voice, about what they said.',
      '- "juiciness": 0–3, how much this is the stuff of gossip (a quarrel, a secret, love, a scandal).',
      '- "gossip": one sentence, in your own words, of what you took from it, as you might pass it on later. Never',
      '  quote them word for word. Empty if there is nothing worth keeping.',
      '- "quote_used": null.',
    ].join('\n'),
  ].join('\n\n');
  return { system: `${npcSystem(npc)}\n\n${recordsRule()}`, user, nonce };
}

const JUICY = [
  'secret',
  'love',
  'hate',
  'kiss',
  'fight',
  'quarrel',
  "don't tell",
  'scandal',
  'cheat',
  'liar',
];

/** Mock mode (no AI): approach when its name is said, otherwise ignore; juiciness from a few words. */
export function mockOverhear(npc: Npc, lines: readonly HeardLine[]): OverhearOutput {
  const all = lines.map((l) => l.text.toLowerCase()).join(' ');
  const juiciness = Math.min(3, JUICY.filter((w) => all.includes(w)).length);
  const named = lines.some((l) => nameSaid(npc.name, l.text));
  const who = lines.at(-1)?.name ?? 'someone';
  return {
    action: named ? 'approach' : 'ignore',
    line: named ? `Did I hear my name? Go on, ${who}.` : '',
    quote_used: null,
    juiciness,
    gossip: juiciness > 0 ? `${who} was talking about something they'd rather keep quiet.` : '',
  };
}

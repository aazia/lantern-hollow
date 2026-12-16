// NPC–NPC talk (living-npcs.md §14.6, npcs.md §5.4–5.5, LAUNCH-PLAN 7b-2): the shape the AI writes a talk in, and the
// code that checks it before anything is said or stored (§15 layer 4: words can't change what matters; code does).
// v1 keeps players out entirely: none of their records go in, and a talk that names a settler is dropped (the
// ambient bank plays instead). Pure.
import { z } from 'zod';
import { TOWN_BANNED } from '../../shared/cast.ts';
import type { Npc } from './cast.ts';
import { NPC_TALK } from './config.ts';
import type { TalkReason } from './director.ts';
import { cleanText, looksLikeInjection } from './records.ts';

const L = NPC_TALK;

// Bounded numbers the model fills in are enums, never open ranges: structured outputs can't enforce min/max, and an
// open number can run away to the token cap (backend1, npc v3).
const NOTABLE = [0, 1, 2, 3] as const;
const DELTAS = Array.from({ length: 2 * L.maxBondDelta + 1 }, (_, i) => i - L.maxBondDelta) as [
  number,
  ...number[],
];

export const NpcTalkOutput = z.object({
  lines: z
    .array(
      z.object({
        by: z.string(),
        text: z
          .string()
          .min(1)
          .max(L.lines.maxChars * 2),
      }),
    )
    .min(L.lines.min)
    .max(L.lines.max),
  summary: z
    .string()
    .min(1)
    .max(L.summaryMax * 2),
  topics: z.array(z.string().max(60)).max(5).default([]),
  notable: z.literal(NOTABLE),
  bond: z.object({ aToB: z.literal(DELTAS), bToA: z.literal(DELTAS) }),
  thoughts: z.object({
    a: z
      .string()
      .max(L.thoughtMax * 2)
      .default(''),
    b: z
      .string()
      .max(L.thoughtMax * 2)
      .default(''),
  }),
  rumour: z
    .string()
    .max(L.rumourMax * 2)
    .optional(),
});
export type NpcTalkOutput = z.infer<typeof NpcTalkOutput>;

/** A talk that passed every check, ready to say and store. */
export interface CheckedTalk {
  lines: { by: string; text: string }[];
  summary: string;
  topics: string[];
  notable: number;
  bond: { aToB: number; bToA: number };
  thoughts: { a: string; b: string };
  /** Kept only when a gossip-disposition NPC took part (npcs.md §5.4). */
  rumour: string | null;
}

export type Check = { ok: true; talk: CheckedTalk } | { ok: false; why: string };

const clampDelta = (d: number): number =>
  Math.max(-L.maxBondDelta, Math.min(L.maxBondDelta, Math.round(Number.isFinite(d) ? d : 0)));

const words = (s: string): string => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ')} `;

/** Does the text name any of these (whole words, case ignored)? */
export function namesAny(text: string, names: readonly string[]): string | null {
  const t = words(text);
  for (const n of names) {
    const w = words(n).trim();
    if (w.length >= 2 && t.includes(` ${w} `)) return n;
  }
  return null;
}

/**
 * Check what the AI wrote. `playerNames`: every settler's name; any mention drops the talk (v1: no player content).
 * Speakers must be the two NPCs and both must speak; no banned words (theirs and the town's); nothing that looks like
 * an injection; bond changes clamped.
 */
export function checkTalk(out: NpcTalkOutput, a: Npc, b: Npc, playerNames: readonly string[]): Check {
  const by = new Map([
    [a.id, a],
    [b.id, b],
  ]);
  const lines: CheckedTalk['lines'] = [];
  for (const l of out.lines) {
    const npc = by.get(l.by);
    if (!npc) return { ok: false, why: `line by ${l.by.slice(0, 20)}, not ${a.id} or ${b.id}` };
    const text = cleanText(l.text, L.lines.maxChars);
    if (!text) return { ok: false, why: 'empty line' };
    const banned = [...npc.voice.banned, ...TOWN_BANNED].find((w) =>
      text.toLowerCase().includes(w.toLowerCase()),
    );
    if (banned) return { ok: false, why: `${npc.id} used a banned phrase` };
    lines.push({ by: npc.id, text });
  }
  if (!lines.some((l) => l.by === a.id) || !lines.some((l) => l.by === b.id))
    return { ok: false, why: 'only one of them spoke' };
  const thoughts = { a: cleanText(out.thoughts.a, L.thoughtMax), b: cleanText(out.thoughts.b, L.thoughtMax) };
  const gossip = [a, b].some((n) => n.cast.gossip.disposition === 'gossip');
  const rumour = gossip && out.rumour ? cleanText(out.rumour, L.rumourMax) || null : null;
  const summary = cleanText(out.summary, L.summaryMax);
  const all = [...lines.map((l) => l.text), summary, thoughts.a, thoughts.b, rumour ?? '', ...out.topics];
  if (all.some(looksLikeInjection)) return { ok: false, why: 'strange words (injection filter)' };
  const named = all.map((t) => namesAny(t, playerNames)).find(Boolean);
  if (named) return { ok: false, why: 'named a settler' };
  return {
    ok: true,
    talk: {
      lines,
      summary,
      topics: out.topics.map((t) => cleanText(t, 60)).filter(Boolean),
      notable: out.notable,
      bond: { aToB: clampDelta(out.bond.aToB), bToA: clampDelta(out.bond.bToA) },
      thoughts,
      rumour,
    },
  };
}

/** What mock mode writes: plain, valid, and shaped by the reason, so tests see real effects. */
export function mockTalk(a: Npc, b: Npc, reason: TalkReason): NpcTalkOutput {
  const fa = a.name.split(' ')[0] ?? a.name;
  const fb = b.name.split(' ')[0] ?? b.name;
  const delta = { tension: -3, repair: 3, confidence: 2, news: 1, 'catch-up': 1 }[reason];
  return {
    lines: [
      { by: a.id, text: `${fb}. Have you got a minute?` },
      { by: b.id, text: `For you, ${fa}, I suppose I have.` },
    ],
    summary: `${fa} and ${fb} talked (${reason}).`,
    topics: [reason],
    notable: reason === 'tension' || reason === 'repair' ? 2 : 1,
    bond: { aToB: delta, bToA: delta },
    thoughts: { a: `${fb} listened, for once.`, b: `${fa} wanted something; I'm not sure what.` },
  };
}

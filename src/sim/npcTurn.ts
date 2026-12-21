// A cast NPC's dialogue turns (npcs.md §5, built per §15): the player's turn, the NPC's opener and its farewell,
// plus the pre-written lines used when the AI can't answer. The NPC comes from the registry (src/sim/cast.ts). Pure.
import { z } from 'zod';
import { DealProposal } from '../../shared/deals.ts';
import type { Rng } from './rng.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from './records.ts';
import { dialogueSystem, npcSystem } from './prompts/npc.v4.ts';
import { judgeSection } from './prompts/judge.v3.ts';
import { Judgement, JudgeFlag } from '../../shared/judge.ts';
import recognitionJson from '../../content/cast/friendship/recognition.json' with { type: 'json' };
import type { Npc } from './cast.ts';
import type { Temperament } from './openers.ts';
import type { WrapUp } from './conversation.ts';

/** When it starts conversations (§5.5f), from its cast file. */
export const temperamentOf = (n: Npc): Temperament => n.cast.temperament;

const busyNote = (busy: string | undefined): string[] =>
  busy
    ? [
        `You were in the middle of something (${busy}); you can mention it once, but you stay and talk for as long as they want.`,
      ]
    : [];

export const DialogueOutput = z
  .object({
    say: z.string().min(1).max(600),
    intent: z.boolean(),
    thought: z.string().max(300).optional(),
    // Literals, not a ranged number: structured outputs can't enforce min/max, and an open number let the model run
    // away into digits until the token cap (seen on npc v3).
    importance: z.literal([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).optional(),
  })
  // The judgement rides along in the dialogue turn (npcs.md §5.3) and is read separately (judgementOf), so a bad
  // judgement never costs the player their reply.
  .loose();

const score = z.literal([0, 1, 2, 3]);

/** The dialogue turn's output: the reply plus the NPC's judgement of the player's turn (npcs.md §5.3), all optional
 *  so a missing judgement never costs the reply. Bounded so the model's JSON can't run away. */
export const DialogueTurnOutput = DialogueOutput.extend({
  scores: z
    .object({ relevance: score, recognition: score, continuity: score, warmth: score })
    .optional()
    .catch(undefined),
  flags: z.array(JudgeFlag).max(JudgeFlag.options.length).optional().catch(undefined),
  reason: z.string().max(200).optional().catch(undefined),
  topics: z.array(z.string().max(40)).max(5).optional().catch(undefined),
  quote_used: z.string().max(80).nullable().optional().catch(undefined),
  /** A deal being settled on in the talk (agreements.md §21.3, phase B): only a pre-fill for the card; code checks it
   *  (src/sim/deals.ts fromProposal) and only the player's Agree binds. A bad one is dropped, never the reply. */
  proposal: DealProposal.optional().catch(undefined),
  /** It brought up what's on its mind (src/sim/mind.ts), so it isn't offered to this settler again. */
  raisedMind: z.boolean().optional().catch(undefined),
});
export type DialogueTurnOutput = z.infer<typeof DialogueTurnOutput>;

/** The judgement in a dialogue turn's output, or null if it's missing or malformed (then friendship doesn't move). */
export function judgementOf(out: DialogueOutput): Judgement | null {
  const o = out as Record<string, unknown>;
  const r = Judgement.safeParse({
    scores: o['scores'],
    flags: o['flags'] ?? [],
    reason: o['reason'],
    topics: o['topics'] ?? [],
    quote_used: o['quote_used'] ?? null,
  });
  return r.success ? r.data : null;
}

/** The dialogue system prompt: with the judge when the NPC has recognition lines (recognition.json), else without. */
export function dialogueSystemFor(npc: Npc): string {
  try {
    return dialogueSystem(npc, judgeSection(npc.id, recognitionJson));
  } catch {
    return npcSystem(npc);
  }
}

/** The NPC's own life for this turn (server/core/mind.ts): trusted time and activity, its inner life as records. */
export interface LifeContext {
  clock: string;
  doing: string;
  inner: TextRecord[];
  /** What this NPC remembers about this player from before (server/core/memory.ts context): only ever theirs. */
  remembered?: TextRecord[];
  /** How the NPC feels about them now and what it would share at that closeness (src/sim/standing.ts). Trusted. */
  standing?: string;
  /** Quote-bank lines that fit this turn (src/sim/quotes.ts). Trusted: verified bank text. */
  quotes?: string;
  /** Whether a gameplay nudge is allowed in this conversation, and which (src/sim/guidance.ts). Trusted. */
  guidance?: string;
  /** A gift the NPC is handing over right now (src/sim/gifts.ts): given in code; the NPC only says so. Trusted. */
  gift?: string;
  /** What's on its mind today (src/sim/mind.ts; cast text, trusted), until it has told this settler. */
  onMind?: { text: string; why: string };
  /** Town news it would pass on to this settler now (src/sim/gossip.ts), as records: written by models. */
  news?: TextRecord[];
  /** A broken deal to raise once, and what it heard of this settler's deals (server DealStore.notes). Trusted: made
   *  by code from stored deals, never the settler's name. Normal talk turns only. */
  deals?: string;
  /** Mushrooms they carry and can't name (src/sim/fungi.ts UNNAMED_LINE): code-made, no names or ids. Hank only. */
  mushrooms?: string;
  /** A town event coming up or under way (src/sim/town-events.ts mentionLine): code-made, no player in it. */
  townEvent?: string;
}

const lifeLines = (life: LifeContext | undefined, nonce: string): string[] =>
  life
    ? [
        `${life.clock} ${life.doing}`,
        life.inner.length
          ? `Your own life (your goals, thoughts and how you mean to behave):\n${renderRecords(life.inner, nonce)}`
          : '',
        life.standing ?? '',
        life.gift ?? '',
        life.deals ?? '',
        life.mushrooms ?? '',
        life.townEvent ?? '',
        life.guidance ?? '',
        life.quotes ?? '',
        life.onMind
          ? `On your mind today: ${life.onMind.text} (Why it matters to you, not to say outright: ${life.onMind.why}) Bring it up once, when there's a natural opening; never force it. If you do bring it up in this reply, add "raisedMind": true to your JSON.`
          : '',
        life.news?.length
          ? `Town news you might pass on, if it comes up naturally (in your own words, your way):\n${renderRecords(life.news, nonce)}`
          : '',
        life.remembered?.length
          ? `What you remember about the person you're talking with, from before (between you and them; bring it up when it fits, don't recite it):\n${renderRecords(life.remembered, nonce)}`
          : '',
      ].filter(Boolean)
    : [];
export type DialogueOutput = z.infer<typeof DialogueOutput>;

export interface DialogueRequest {
  system: string;
  user: string;
  nonce: string;
}

/** Keep prompts small: only the most recent lines of this conversation (§15 layer 6). */
export const HISTORY_LINES = 8;

export function buildDialogue(
  npc: Npc,
  history: readonly TextRecord[],
  said: TextRecord,
  rng: Rng,
  busy?: string,
  life?: LifeContext,
  /** Everything the NPC has said in this conversation, older than `history` reaches (never repeat it). */
  alreadySaid: readonly TextRecord[] = [],
  /** Set on the one retry after a reply that only repeated itself. */
  repeated = false,
  /** Group talk (multiplayer.md §12): the other settlers listening, names already cleaned. Empty: one-to-one, and
   *  the prompt is exactly as it always was. */
  listeners: readonly string[] = [],
): DialogueRequest {
  const nonce = makeNonce(rng);
  const recent = history.slice(-HISTORY_LINES);
  const inRecent = new Set(recent.map((r) => r.id));
  const older = alreadySaid.filter((r) => !inRecent.has(r.id));
  const user = [
    `Records for this turn use nonce "${nonce}".`,
    ...lifeLines(life, nonce),
    older.length
      ? `What you've already said earlier in this conversation (don't say any of it again):\n${renderRecords(older, nonce)}`
      : '',
    recent.length
      ? `Earlier in this conversation:\n${renderRecords(recent, nonce)}`
      : 'This is the start of the conversation.',
    `What ${said.speakerName} just said to you:\n${renderRecords([said], nonce)}`,
    listeners.length ? groupNote(listeners) : '',
    ...busyNote(busy),
    repeated
      ? `Your first try only repeated things you'd already said. Say something new this time, as ${first(npc)}, in JSON.`
      : `Reply as ${first(npc)}, in JSON.`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { system: `${dialogueSystemFor(npc)}\n\n${recordsRule()}`, user, nonce };
}

/** Group talk: who else hears the reply, and that private things stay private (trusted text, cleaned names). */
const groupNote = (listeners: readonly string[]): string =>
  `Also here, listening: ${listeners.join(', ')} (settlers). Everyone here hears your reply. Answer the one who just ` +
  `spoke; you may bring the others in. Don't bring up anything private about anyone in front of the others.`;

/** The opener turn: the player just walked up, and the NPC feels like talking. */
export function buildOpener(
  npc: Npc,
  history: readonly TextRecord[],
  playerName: string,
  rng: Rng,
  busy?: string,
  life?: LifeContext,
): DialogueRequest {
  const nonce = makeNonce(rng);
  const recent = history.slice(-HISTORY_LINES);
  const who = cleanName(playerName);
  const user = [
    `Records for this turn use nonce "${nonce}".`,
    ...lifeLines(life, nonce),
    recent.length
      ? `You have talked with ${who} before. The last things said:\n${renderRecords(recent, nonce)}`
      : `You haven't talked with ${who} before.`,
    `${who} has just walked up close to you, and you feel like talking. Start the conversation: one short, natural line, as ${first(npc)}. If you've talked before you may pick up a thread. Set "intent" to false.`,
    ...busyNote(busy),
  ].join('\n\n');
  return { system: `${npcSystem(npc)}\n\n${recordsRule()}`, user, nonce };
}

/** The NPC ends the conversation: a lull (nobody has spoken for a while) or it's busy. */
export function buildFarewell(
  npc: Npc,
  history: readonly TextRecord[],
  playerName: string,
  reason: Exclude<WrapUp, null>,
  busy: string | undefined,
  rng: Rng,
  life?: LifeContext,
  /** Group talk (multiplayer.md §12): the others there, names already cleaned. Empty: the one-to-one goodbye, its
   *  prompt exactly as it always was. */
  others: readonly string[] = [],
): DialogueRequest {
  const nonce = makeNonce(rng);
  const who = cleanName(playerName);
  const later = busy ? ` (you'll get back to ${busy})` : '';
  // The only farewell the NPC starts (src/sim/conversation.ts): minutes of real silence from someone still nearby.
  const why = others.length
    ? `${[who, ...others].join(', ')} are still here with you, but nobody has said anything for a few minutes. Say to all of them, kindly and in your own way, that you'll pick this up another time${later}. Don't bring up anything private about anyone.`
    : `${who} is still nearby but has said nothing for a few minutes. Say, kindly and in your own way, that you'll pick this up another time${later}.`;
  const user = [
    `Records for this turn use nonce "${nonce}".`,
    ...lifeLines(life, nonce),
    history.length ? `The conversation so far:\n${renderRecords(history.slice(-HISTORY_LINES), nonce)}` : '',
    `${why} One short line, as ${first(npc)}. You can mention when you might see them again. Set "intent" to false.`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { system: `${npcSystem(npc)}\n\n${recordsRule()}`, user, nonce };
}

/** A player's name as NPC text may carry it: letters, digits, space, _ and -, at most 32. */
export const cleanName = (n: string): string => n.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 32) || 'someone';

const first = (n: Npc): string => n.name.split(' ')[0] ?? n.name;

/**
 * Pre-written lines (§8, §20.8): latency beats, outage excuses (the voice file's own), tiredness at the budget cap,
 * strange words, goodbyes and greetings when the AI can't write them. Plain, so they fit any voice.
 */
export function linesFor(n: Npc) {
  const f = first(n);
  const greetings = n.voice.examples.filter((e) => /greet/i.test(e.mood)).map((e) => e.text);
  return {
    thinking: [`${f} thinks about that for a moment.`, `${f} takes a breath before answering.`],
    outage: n.voice.runaway,
    tired: ["I'm worn out today. Let's talk tomorrow.", "I've no words left today. Tomorrow?"],
    bye: ['I should get on. See you around.', "I'll let you be. Come find me another time."],
    busyBye: ["Sorry, I've got to get back to it. Another time?", 'I need to get on with this. Talk later.'],
    greet: greetings.length ? greetings : ['Oh, hello.'],
    strange: ['You speak strangely, like someone trying to cast a spell on me.', 'Those are odd words.'],
  };
}
export type Lines = ReturnType<typeof linesFor>;

// A cast NPC's dialogue turns (npcs.md §5, built per §15): the player's turn, the NPC's opener and its farewell,
// plus the pre-written lines used when the AI can't answer. The NPC comes from the registry (src/sim/cast.ts). Pure.
import { z } from 'zod';
import type { Rng } from './rng.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from './records.ts';
import { npcSystem } from './prompts/npc.v1.ts';
import type { Npc } from './cast.ts';
import type { Temperament } from './openers.ts';
import type { WrapUp } from './conversation.ts';

/** When it starts conversations (§5.5f), from its cast file. */
export const temperamentOf = (n: Npc): Temperament => n.cast.temperament;

const busyNote = (busy: string | undefined): string[] =>
  busy
    ? [
        `You are busy right now: ${busy}. Kindly let them know early on, keep replies short, and start wrapping up within a couple of exchanges.`,
      ]
    : [];

export const DialogueOutput = z.object({
  say: z.string().min(1).max(600),
  intent: z.boolean(),
  thought: z.string().max(300).optional(),
  importance: z.number().int().min(1).max(10).optional(),
});

/** The NPC's own life for this turn (server/core/mind.ts): trusted time and activity, its inner life as records. */
export interface LifeContext {
  clock: string;
  doing: string;
  inner: TextRecord[];
}

const lifeLines = (life: LifeContext | undefined, nonce: string): string[] =>
  life
    ? [
        `${life.clock} ${life.doing}`,
        life.inner.length
          ? `Your own life (your goals, thoughts and how you mean to behave):\n${renderRecords(life.inner, nonce)}`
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
): DialogueRequest {
  const nonce = makeNonce(rng);
  const recent = history.slice(-HISTORY_LINES);
  const user = [
    `Records for this turn use nonce "${nonce}".`,
    ...lifeLines(life, nonce),
    recent.length
      ? `Earlier in this conversation:\n${renderRecords(recent, nonce)}`
      : 'This is the start of the conversation.',
    `What ${said.speakerName} just said to you:\n${renderRecords([said], nonce)}`,
    ...busyNote(busy),
    `Reply as ${first(npc)}, in JSON.`,
  ].join('\n\n');
  return { system: `${npcSystem(npc)}\n\n${recordsRule()}`, user, nonce };
}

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
): DialogueRequest {
  const nonce = makeNonce(rng);
  const who = cleanName(playerName);
  const why =
    reason === 'busy'
      ? `You need to get back to what you were doing${busy ? ` (${busy})` : ''}. Excuse yourself kindly.`
      : `The conversation with ${who} has gone quiet for a while. Make a natural excuse to get on with your day, or say goodbye in your own way.`;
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

const cleanName = (n: string): string => n.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 32) || 'someone';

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

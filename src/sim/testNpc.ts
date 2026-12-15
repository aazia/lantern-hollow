// The Phase 0 test NPC: a code-driven routine and a dialogue turn built per §15. Pure.
import { z } from 'zod';
import type { Rng } from './rng.ts';
import { makeNonce, recordsRule, renderRecords, type TextRecord } from './records.ts';
import { TEST_NPC_SYSTEM } from './prompts/testNpc.v3.ts';
import type { Pose } from './movement.ts';
import type { Temperament } from './openers.ts';
import type { WrapUp } from './conversation.ts';

export const TEST_NPC = { id: 'lamplighter', name: 'the Lamplighter' } as const;

/** Fairly sociable, but distracted while lighting the lamps at dusk. [DEFAULT, Azia to confirm] */
export const TEST_NPC_TEMPERAMENT: Temperament = {
  sociability: 0.6,
  moodByPhase: { dawn: 0.8, day: 1, dusk: 0.5, night: 1 },
};

const busyNote = (busy: string | undefined): string[] =>
  busy
    ? [
        `You are busy right now: ${busy}. Kindly let them know early on, keep replies short, and start wrapping up within a couple of exchanges.`,
      ]
    : [];

/** Lamps along the bank the Lamplighter walks between, metres. Placeholder spots near the arrival area. */
const ROUTE: readonly { x: number; z: number }[] = [
  { x: -6, z: -10 },
  { x: 4, z: -4 },
  { x: 8, z: 6 },
  { x: -2, z: 12 },
];
const LEG_MS = 90_000; // walk one leg in 60 s, then pause 30 s at the lamp
const WALK_MS = 60_000;

/** Where the routine puts the NPC at a given time. A formula of time, so ticks can catch up after gaps (§20.5). */
export function routinePose(ms: number): Pose {
  const leg = Math.floor(ms / LEG_MS);
  const t = Math.min(1, (ms % LEG_MS) / WALK_MS);
  const a = ROUTE[leg % ROUTE.length] as { x: number; z: number };
  const b = ROUTE[(leg + 1) % ROUTE.length] as { x: number; z: number };
  const e = t * t * (3 - 2 * t);
  return { x: a.x + (b.x - a.x) * e, y: 0, z: a.z + (b.z - a.z) * e, rotY: Math.atan2(b.x - a.x, b.z - a.z) };
}

export const DialogueOutput = z.object({
  say: z.string().min(1).max(600),
  concern: z.boolean(),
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
    'Reply as the Lamplighter, in JSON.',
  ].join('\n\n');
  return { system: `${TEST_NPC_SYSTEM}\n\n${recordsRule()}`, user, nonce };
}

/** The opener turn: the player just walked up, and the NPC feels like talking. */
export function buildOpener(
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
    `${who} has just walked up close to you, and you feel like talking. Start the conversation: one short, natural line, as the Lamplighter. If you've talked before you may pick up a thread. Set "concern" to false.`,
    ...busyNote(busy),
  ].join('\n\n');
  return { system: `${TEST_NPC_SYSTEM}\n\n${recordsRule()}`, user, nonce };
}

/** The NPC ends the conversation: a lull (nobody has spoken for a while) or it's busy. */
export function buildFarewell(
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
      : `The conversation with ${who} has gone quiet for a while. Make a natural excuse to get on with your evening, or say goodbye warmly.`;
  const user = [
    `Records for this turn use nonce "${nonce}".`,
    ...lifeLines(life, nonce),
    history.length ? `The conversation so far:\n${renderRecords(history.slice(-HISTORY_LINES), nonce)}` : '',
    `${why} One short line, as the Lamplighter. You can mention when you might see them again. Set "concern" to false.`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { system: `${TEST_NPC_SYSTEM}\n\n${recordsRule()}`, user, nonce };
}

const cleanName = (n: string): string => n.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 32) || 'someone';

/** Pre-written lines (§8, §20.8): latency beats, outage excuses, tiredness at the budget cap, strange words. */
export const LINES = {
  thinking: [
    'Hm, let me think about that…',
    'The Lamplighter trims a wick while thinking.',
    'Give me a moment, the lamp is sputtering.',
  ],
  outage: [
    'Oh! A lamp just went out down the bank. Hold that thought!',
    'Sorry, sorry, I hear the river rising. Back soon!',
    "My wick! It's smoking. I have to run.",
  ],
  tired: [
    "I'm worn thin tonight, friend. Let's talk more tomorrow.",
    'The lamps have taken all my words today. Tomorrow?',
  ],
  /** Wellbeing pre-check (§16.10): in character, no AI call. No AI call, nothing stored. */
  care: [
    "I'm really glad you told me. That sounds like too much to carry by yourself. Is there someone you trust you could reach out to today? I'll keep the lamp lit while you do.",
    "Come, sit by the lamp a moment. What you said matters, and so do you. Please don't hold it alone: is there someone you trust you could talk to today?",
  ],
  bye: [
    "Well, the lamps won't trim themselves. Goodnight, friend.",
    "I'll let you be. Come find me by the river any evening.",
    'Mm. I should walk the bank before the mist comes. Until next time.',
  ],
  busyBye: [
    'Forgive me, I really must get these lamps lit before dark. Another time?',
    "I'm sorry to rush off, the bank goes dark fast. Talk later!",
  ],
  greet: [
    'Oh, hello there. Come to watch the lamps wake up?',
    'Evening! Mind the wick, it spits.',
    "Ah, a visitor. The river is quiet tonight, isn't it?",
  ],
  strange: [
    'You speak strangely, like someone trying to cast a spell on me.',
    'Those are odd words. Are you trying to enchant a lamplighter?',
  ],
};

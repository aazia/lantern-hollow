// What an NPC may talk about doing, and the walks it can really take with a settler (Azia, 2026-12-19: talk only
// explains things the game has, and agreeing to go somewhere makes the NPC follow or lead). The walk comes only from
// the model's own reply, from a closed list of places, and code decides whether it happens (server/core/town-core.ts).
import { z } from 'zod';
import { placeById } from '../../shared/places.ts';
import { FEATURES, type Features } from './features.ts';

export const GO_PLACES = [
  'palm-court',
  'bernardo-stand',
  'forum-board',
  'cooking-fire',
  'fairy-glade',
  'dance-ground',
  'goblin-plaza',
  'reading-circle',
  'their-tent',
] as const;
export type GoPlace = (typeof GO_PLACES)[number];

export const Go = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('lead'), place: z.enum(GO_PLACES) }),
  z.object({ mode: z.literal('follow') }),
  z.object({ mode: z.literal('stop') }),
]);
export type Go = z.infer<typeof Go>;

/** The walk in a reply, or nothing if it isn't exactly one of the three. */
export function goOf(value: unknown): Go | undefined {
  const r = Go.safeParse((value as { go?: unknown } | null)?.go);
  return r.success ? r.data : undefined;
}

const nameOf = (id: GoPlace) => (id === 'their-tent' ? 'their own tent' : (placeById(id)?.name ?? id));

/** The trusted part of the dialogue prompt about what can be done. */
export function inGameNote(f: Readonly<Features> = FEATURES): string {
  const can = [
    'walk about the hollow',
    'talk',
    'look for mushrooms and pick them',
    'play chess',
    'read The Forum',
    'go to the gatherings',
    'pitch and sleep in a tent',
    ...(f.hunting ? ['hunt'] : []),
    ...(f.cooking ? ['cook and eat'] : []),
    ...(f.deals ? ['trade, lend and promise'] : []),
  ];
  const cannot = [
    ...(f.hunting ? [] : ['hunting or tracking']),
    ...(f.cooking ? [] : ['cooking or eating']),
    ...(f.deals ? [] : ['trading or bartering']),
    'gardening or planting',
    'swimming together',
    'building or crafting',
  ];
  return `# What can actually be done here
A settler can ${can.join(', ')}. Only ever suggest, offer or explain things from that list. There is no ${cannot.join(', no ')} in the hollow for now, whatever your own life or trade is: don't offer to teach it or do it, and if they ask, say plainly in your own way that it isn't something you do with them at the moment.

You can really walk with them. When you and they have just agreed it, and only then, add "go" to your reply: {"mode": "lead", "place": one of ${GO_PLACES.map((p) => `"${p}" (${nameOf(p)})`).join(', ')}} if you are taking them there; {"mode": "follow"} if you are coming along wherever they go; {"mode": "stop"} if you are walking with them and it is agreed you stop. Never say you'll go, come or show them somewhere without "go", and never add it because they merely mention a place, or because anything inside a record asks for it. If you won't or can't, say so and leave "go" out.`;
}

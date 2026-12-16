// How an NPC feels about a player, shown only through behaviour (npcs.md §5.3; decision #161: relationship values are
// never shown to players). Pure. The prompt gets behaviours ("tells", content/cast/tells/<npc>.json, characters'),
// never a band name or a number. What opens with closeness (stories, secrets) ramps in just before its threshold
// instead of switching on at once, rolled once per conversation so it doesn't flicker from turn to turn.
import { UNLOCKS, type Band, type Tell, type TellsFile } from '../../shared/cast.ts';
import type { Npc } from './cast.ts';
import { coin } from './guidance.ts';

export const STANDING = {
  /** Where each band begins (friendship 0–100). Internal names only: never player-facing. [DEFAULT, Azia to confirm] */
  bands: [
    ['stranger', 0],
    ['acquaintance', UNLOCKS.gossip],
    ['friend', UNLOCKS.story],
    ['close', UNLOCKS.secret1],
    ['known', UNLOCKS.deep],
  ] as const satisfies readonly (readonly [Band, number])[],
  stories: UNLOCKS.story,
  /** Next-band behaviour starts appearing this many points before the band, rising from never to always. [DEFAULT] */
  rampWidth: 10,
  /** A judged loss this recent leaves the NPC a little cool ("slight"). [DEFAULT] */
  slightMs: 3 * 86_400_000,
  /** Tells shown per turn. */
  perTurn: 4,
} as const;

export interface StandingInput {
  friendship: number;
  /** The highest friendship this player ever had with the NPC: falling a band below it is "neglect". */
  highest: number;
  /** When the player last lost friendship with the NPC through a judged turn, if ever. */
  lastLossAt: number | null;
  now: number;
  /** Identifies the conversation: rolls are stable within it, different across conversations. */
  conversationKey: string;
  name: string;
}

export function bandOf(friendship: number): Band {
  let b: Band = 'stranger';
  for (const [name, at] of STANDING.bands) if (friendship >= at) b = name;
  return b;
}

const bandIndex = (b: Band) => STANDING.bands.findIndex(([n]) => n === b);

/** 0 well below `threshold`, rising to 1 at it (STANDING.rampWidth). */
export function rampChance(friendship: number, threshold: number): number {
  return Math.min(1, Math.max(0, (friendship - (threshold - STANDING.rampWidth)) / STANDING.rampWidth));
}

/** Does something that opens at `threshold` show in this conversation? Stable per conversation and per thing. */
export const opens = (i: StandingInput, threshold: number, what: string): boolean =>
  i.friendship >= threshold || coin(`${i.conversationKey}:${what}`) < rampChance(i.friendship, threshold);

export function cooledState(i: StandingInput): 'slight' | 'neglect' | null {
  if (i.lastLossAt !== null && i.now - i.lastLossAt < STANDING.slightMs) return 'slight';
  if (bandIndex(bandOf(i.friendship)) < bandIndex(bandOf(i.highest))) return 'neglect';
  return null;
}

/** A few tells from a list, rotated per conversation so the same ones don't come up every time. */
function some(list: readonly Tell[], n: number, key: string): Tell[] {
  if (list.length <= n) return [...list];
  const start = Math.floor(coin(key) * list.length);
  return Array.from({ length: n }, (_, k) => list[(start + k) % list.length]).filter((t): t is Tell => !!t);
}

/** The behaviours for this turn: the current band's, a cooled state's when it applies, and next-band ones leaking in. */
export function tellsFor(t: TellsFile, i: StandingInput): Tell[] {
  const band = bandOf(i.friendship);
  const cooled = cooledState(i);
  const next = STANDING.bands[bandIndex(band) + 1];
  const leaked = next
    ? t.bands[next[0]].filter((tell, k) => tell.leak && opens(i, next[1], `leak:${next[0]}:${k}`)).slice(0, 2)
    : [];
  const own = cooled ? STANDING.perTurn - 2 : STANDING.perTurn - leaked.length;
  return [
    ...(cooled ? some(t.cooled[cooled], 2, `${i.conversationKey}:${cooled}`) : []),
    ...some(t.bands[band], Math.max(1, own), `${i.conversationKey}:${band}`),
    ...leaked,
  ];
}

const FALLBACK: readonly [number, string][] = [
  [
    0,
    "You hardly know them yet. Be yourself, curious and a little reserved; you don't share anything private.",
  ],
  [10, "You're getting to know them and you like where it's going. Still nothing private."],
  [UNLOCKS.gossip, 'You like them. You might pass on a bit of town news, kindly.'],
  [UNLOCKS.story, 'They are a friend. You tell them stories from your own life when one fits.'],
  [UNLOCKS.secret1, "They are a good friend; you trust them with things you don't tell most people."],
  [UNLOCKS.home, 'They are one of the people closest to you here. Your home is open to them.'],
  [UNLOCKS.deep, 'They know you as few ever have.'],
];

/** The standing section of the turn: behaviour only, never a number or a band name. */
export function standing(npc: Npc, i: StandingInput, tells?: TellsFile): string {
  const lines: string[] = [];
  if (tells) {
    lines.push(
      `How you are with ${i.name} right now (show it in what you do and say; never describe or name it):\n${tellsFor(
        tells,
        i,
      )
        .map((t) => `- ${t.text}`)
        .join('\n')}`,
    );
  } else {
    let band = FALLBACK[0]?.[1] ?? '';
    for (const [at, text] of FALLBACK) if (i.friendship >= at) band = text;
    lines.push(`How you feel about ${i.name} right now: ${band}`);
  }
  if (npc.cast.stories.length && opens(i, STANDING.stories, 'stories'))
    lines.push(
      `Stories of yours you could tell ${i.name}, if one fits (one at a time, never forced):\n${npc.cast.stories.map((s) => `- ${s}`).join('\n')}`,
    );
  const secrets = npc.cast.secrets.filter((s, k) => opens(i, s.at, `secret:${k}`));
  if (secrets.length)
    lines.push(
      `Things you could now confide in ${i.name}, only if the moment truly invites it (once, quietly):\n${secrets.map((s) => `- ${s.text}`).join('\n')}`,
    );
  return lines.join('\n\n');
}

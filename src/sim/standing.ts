// How an NPC feels about a player now, in words, and what it would share at that closeness (npcs.md §5.3: friendship
// thresholds unlock gossip 20, stories 40, secrets by their own `at`, home 80, deep 100). Pure; the turn shows it to
// the NPC as trusted text (never the number), and the NPC lets it show in character.
import type { Npc } from './cast.ts';

export const STANDING = {
  /** Friendship (0–100) at which each kind of sharing opens. [DEFAULT, Azia to confirm] (npcs.md §5.3) */
  gossip: 20,
  stories: 40,
  home: 80,
  deep: 100,
} as const;

const BANDS: readonly [number, string][] = [
  [
    0,
    "You hardly know them yet. Be yourself, curious and a little reserved; you don't share anything private.",
  ],
  [10, "You're getting to know them and you like where it's going. Still nothing private."],
  [STANDING.gossip, 'You like them. You might pass on a bit of town news, kindly.'],
  [STANDING.stories, 'They are a friend. You tell them stories from your own life when one fits.'],
  [60, "They are a good friend; you trust them with things you don't tell most people."],
  [STANDING.home, 'They are one of the people closest to you here. Your home is open to them.'],
  [STANDING.deep, 'They know you as few ever have.'],
];

export function standing(npc: Npc, friendship: number, name: string): string {
  let band = BANDS[0]?.[1] ?? '';
  for (const [at, text] of BANDS) if (friendship >= at) band = text;
  const lines = [`How you feel about ${name} right now: ${band}`];
  if (friendship >= STANDING.stories && npc.cast.stories.length)
    lines.push(
      `Stories of yours you could tell ${name}, if one fits (one at a time, never forced):\n${npc.cast.stories.map((s) => `- ${s}`).join('\n')}`,
    );
  const secrets = npc.cast.secrets.filter((s) => friendship >= s.at);
  if (secrets.length)
    lines.push(
      `Things you could now confide in ${name}, only if the moment truly invites it (once, quietly):\n${secrets.map((s) => `- ${s.text}`).join('\n')}`,
    );
  return lines.join('\n\n');
}

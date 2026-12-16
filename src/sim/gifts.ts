// Welcome gifts (survival.md §16.7 step 6): soon after a settler arrives, Hank finds them, gives them a knife and
// offers to teach them to hunt. Given in code, once ever, never by the model's say-so; the model is only told it is
// happening, so its words match the item. Pure.
export const WELCOME_GIFTS = {
  /** Who gives what. [DEFAULT, Azia to confirm] */
  byNpc: { hank: 'knife' } as Readonly<Record<string, string>>,
  /** Never in a conversation where the wellbeing check fired, nor within this long after it (§16.10; PM). */
  afterCareMs: 24 * 3_600_000,
} as const;

export interface GiftCheck {
  npcId: string;
  /** The player already carries one (bag or pantry). */
  has: (item: string) => boolean;
  /** This NPC already gave it to this player, ever. */
  given: (item: string) => boolean;
  /** When the wellbeing check last fired for this player, if ever. */
  lastCareAt: number | null;
  /** The NPC is holding a care exchange with them in this conversation. */
  caringNow: boolean;
  now: number;
}

/** The item this NPC should hand over now, or null. */
export function giftDue(c: GiftCheck): string | null {
  const item = WELCOME_GIFTS.byNpc[c.npcId];
  if (!item || c.has(item) || c.given(item) || c.caringNow) return null;
  if (c.lastCareAt !== null && c.now - c.lastCareAt < WELCOME_GIFTS.afterCareMs) return null;
  return item;
}

/** What the NPC's turn is told (trusted text). */
export const giftLine = (itemName: string): string =>
  `Right now, as you greet them, you are handing them a ${itemName.toLowerCase()} of their own: it is theirs from this moment. Say so in your own way, briefly, and offer to teach them to hunt with it.`;

/** When the AI is unavailable: a plain line that still says what happened. */
export const giftFallback = (itemName: string): string =>
  `Here. A ${itemName.toLowerCase()}, yours now. Every settler needs one. Come find me if you want to learn to hunt with it.`;

// Guidance (npcs.md §5.3a): whether an NPC may nudge a player towards something useful in this conversation. Decided
// in code at the start of each conversation; the NPC only ever gives one nudge, in character, never a list.
import type { Npc } from './cast.ts';
import { keywords } from './memory.ts';

export const GUIDANCE = {
  /** A new player's first conversations always allow a nudge. [DEFAULT, Azia to confirm] (npcs.md §5.3a) */
  alwaysFirst: 5,
  /** After that, this share of conversations. [DEFAULT, Azia to confirm] (npcs.md §5.3a) */
  share: 0.5,
  /** Deep talk switches guidance off: mean (recognition + continuity) over the last turns judged in this
   *  conversation at or above this (0–6), over at least `deepTurns` turns. [DEFAULT, Azia to confirm] */
  deepAt: 4,
  deepTurns: 3,
  /** Nudges offered to the model per turn (it uses at most one per conversation). */
  offered: 3,
} as const;

/** Stable 0–1 from a string (FNV-1a), so a conversation's coin flip is the same on every turn and after a restart. */
export function coin(key: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  return h / 2 ** 32;
}

export interface GuidanceCheck {
  /** Conversations this player has finished with any NPC (episodes). */
  conversationsBefore: number;
  /** Identifies this conversation (npc, player, when it began). */
  conversationKey: string;
  /** recognition + continuity of each judged turn in this conversation so far, oldest first. */
  depth: readonly number[];
}

/** Deep talk: the mean (recognition + continuity) of the last `deepTurns` judged turns is at least `deepAt`. */
export function deepTalk(depth: readonly number[]): boolean {
  const recent = depth.slice(-GUIDANCE.deepTurns);
  return (
    recent.length >= GUIDANCE.deepTurns &&
    recent.reduce((a, b) => a + b, 0) / recent.length >= GUIDANCE.deepAt
  );
}

export function guidanceOn(c: GuidanceCheck): boolean {
  if (deepTalk(c.depth)) return false;
  if (c.conversationsBefore < GUIDANCE.alwaysFirst) return true;
  return coin(c.conversationKey) < GUIDANCE.share;
}

/** The nudges that fit what's being said best (then the NPC's own order), for the turn. */
export function pickNudges(npc: Npc, about: string, k: number = GUIDANCE.offered): string[] {
  const q = keywords(about);
  return npc.cast.guidance.nudges
    .map((n, i) => ({ n, i, score: [...keywords(n)].filter((w) => q.has(w)).length }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, k)
    .map((x) => x.n);
}

export function guidanceSection(npc: Npc, on: boolean, about: string): string {
  if (!on)
    return 'No gameplay tips in this conversation: just talk with them, stay with the person and the ideas.';
  return `If it fits naturally, you may give them one practical pointer from what you know (${npc.cast.guidance.specialty}), at most once in this conversation, in your own words, never as a list. Some that might fit:\n${pickNudges(
    npc,
    about,
  )
    .map((n) => `- ${n}`)
    .join('\n')}`;
}

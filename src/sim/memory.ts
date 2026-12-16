// Memory that lasts (living-npcs.md §14.2, npcs.md §5.4): the rules, pure. Storage is server/core/memory.ts.
// Built for P10 too: an episode is any conversation (NPC–player now, NPC–NPC later), and a bond is any relationship
// (friendship with a player now, affinity with another NPC later), moved only by bond events that carry a reason.
import { z } from 'zod';
import { hollowTime } from './clock.ts';

export const MEMORY_LIMITS = {
  /** The last episodes with this player shown in a dialogue call ("last Tuesday, by the river"). */
  episodesInPrompt: 3,
  /** Remembered facts about one player kept; the least important go first. */
  factsPerPlayer: 12,
  factsInPrompt: 8,
  /** The running summary of one player. */
  notesChars: 800,
  /** Memories from the stream in any call (§14.2: about 15). */
  memoriesInPrompt: 15,
} as const;

/** How the NPC places a past moment in time, from New York calendar days (one real day = one in-game day). */
export function whenSaid(thenMs: number, nowMs: number): string {
  const then = hollowTime(thenMs).dayKey;
  const days = Math.round((Date.parse(hollowTime(nowMs).dayKey) - Date.parse(then)) / 86_400_000);
  const weekday = new Date(`${then}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    timeZone: 'UTC',
  });
  if (days <= 0) return 'earlier today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `on ${weekday}`;
  if (days < 14) return `last week, on ${weekday}`;
  const date = new Date(`${then}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  return `on ${date}`;
}

/** "yesterday, by the river" */
export const whenAndWhere = (thenMs: number, nowMs: number, place: string | null): string =>
  place ? `${whenSaid(thenMs, nowMs)}, ${place}` : whenSaid(thenMs, nowMs);

const STOP = new Set(
  'that this with have from they them what when where which would could should about there their your just like been were will into than then very much some more also only over really'.split(
    ' ',
  ),
);

/** Lower-case content words (4+ letters), for keyword relevance (§14.2: keyword match done in code). */
export function keywords(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().match(/[a-zà-ÿ']{4,}/g) ?? [])
    if (!STOP.has(w)) out.add(w.replace(/'s$/, ''));
  return out;
}

export interface Rankable {
  text: string;
  tags: readonly string[];
  importance: number;
  at: number;
}

/**
 * Recency × importance × relevance (§14.2). Recency halves every 3 days; relevance is 1 plus the share of the
 * query's keywords found in the memory's text and tags, so an unrelated memory still competes on the other two.
 */
export function rankMemories<T extends Rankable>(
  ms: readonly T[],
  query: string,
  now: number,
  n: number,
): T[] {
  const q = keywords(query);
  const score = (m: T): number => {
    const words = keywords(`${m.text} ${m.tags.join(' ')}`);
    let hits = 0;
    for (const w of q) if (words.has(w)) hits++;
    const relevance = 1 + (q.size ? hits / q.size : 0);
    return (m.importance / 10) * 0.5 ** ((now - m.at) / (3 * 86_400_000)) * relevance;
  };
  return [...ms].sort((a, b) => score(b) - score(a)).slice(0, n);
}

const neutral = z.string().trim().min(1);

/**
 * What the after-conversation job returns (one Haiku call). Everything is plain third person, never in the NPC's
 * voice (§14.8a), and attributed ("Kip said..."), so voice doesn't drift and claims stay claims (§15).
 */
export const EpisodeOutput = z.strictObject({
  /** One to three sentences: who said what that matters. */
  summary: neutral.max(400),
  topics: z.array(neutral.max(40)).max(5),
  /** 0 small talk · 1 something personal · 2 a disagreement, confidence or news · 3 a turning point. */
  notable: z.number().int().min(0).max(3),
  /** The NPC's whole picture of this player, rewritten to include this conversation. */
  notes: neutral.max(MEMORY_LIMITS.notesChars),
  /** New things the player said about themselves worth remembering ("works nights", "has a sister"). */
  facts: z
    .array(z.strictObject({ text: neutral.max(160), importance: z.number().int().min(1).max(10) }))
    .max(4),
  /** What the NPC will carry from it into its own life (its memory stream). */
  memories: z
    .array(
      z.strictObject({
        text: neutral.max(300),
        importance: z.number().int().min(1).max(10),
        tags: z.array(neutral.max(40)).max(6),
      }),
    )
    .max(3),
});
export type EpisodeOutput = z.infer<typeof EpisodeOutput>;

/** Bond ranges: hidden friendship with a player is 0–100 (§5.3); NPC–NPC affinity is −100…100 (§14.6, P10). */
export const BOND_RANGE = { player: [0, 100], npc: [-100, 100] } as const;
export type BondKind = keyof typeof BOND_RANGE;

export const clampBond = (kind: BondKind, v: number): number =>
  Math.max(BOND_RANGE[kind][0], Math.min(BOND_RANGE[kind][1], v));

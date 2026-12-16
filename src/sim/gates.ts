// Gates that open on how people get on (numbers in GATES, src/sim/config.ts): conversation depth for guidance-off and
// the journal (arcs.md §6.1, npcs.md §5.3a), Bernardo's paper (npcs.md §5.7), hostility levels (survival.md §16.8).
// Pure; the server keeps the counters and calls these.
import type { JudgeScores } from '../../shared/judge.ts';
import { UNLOCKS } from '../../shared/cast.ts';
import { GATES } from './config.ts';

export interface DepthTurn {
  scores: Pick<JudgeScores, 'recognition' | 'continuity'>;
  /** The player shared something personal and genuine in this turn. */
  intimate?: boolean;
}

/** Depth over the last `window` judged turns (0–7), or null before `minTurns`. */
export function conversationDepth(turns: readonly DepthTurn[]): number | null {
  const { window, minTurns, intimacyBonus } = GATES.depth;
  if (turns.length < minTurns) return null;
  const last = turns.slice(-window);
  const avg = last.reduce((a, t) => a + t.scores.recognition + t.scores.continuity, 0) / last.length;
  return avg + (last.some((t) => t.intimate) ? intimacyBonus : 0);
}

/** Guidance switches off for the rest of the conversation once this is true (it never switches back on). */
export const isDeep = (depth: number | null): boolean => depth !== null && depth >= GATES.depth.deep;

/** The journal is offered now, if the player has none yet: deep enough, and friendship ≥ 40 with this NPC. */
export const journalReady = (depth: number | null, friendship: number): boolean =>
  depth !== null && depth >= GATES.depth.journal && friendship >= UNLOCKS.story;

export interface ForumInvolvement {
  conversations: number;
  gossipShared: number;
  /** Each player's friendship with Bernardo. */
  friendships: readonly number[];
}

export function forumInvolvement(i: ForumInvolvement): number {
  const f = GATES.forum;
  return (
    i.conversations * f.conversationWeight +
    i.gossipShared * f.gossipWeight +
    i.friendships.reduce((a, x) => a + Math.max(0, x), 0) * f.friendshipWeight
  );
}

export const forumStarts = (i: ForumInvolvement): boolean => forumInvolvement(i) >= GATES.forum.start;

export type HostilityLevel = 'none' | 'wronged' | 'danger';

export function hostilityLevel(h: number): HostilityLevel {
  if (h >= GATES.hostility.danger) return 'danger';
  if (h >= GATES.hostility.wronged) return 'wronged';
  return 'none';
}

/** Code's part of the attack check: at danger for long enough (warnings, the director and new-player rules apply too). */
export const dangerLongEnough = (h: number, dangerSinceMs: number | null, now: number): boolean =>
  hostilityLevel(h) === 'danger' &&
  dangerSinceMs !== null &&
  now - dangerSinceMs >= GATES.hostility.dangerSustainH * 3_600_000;

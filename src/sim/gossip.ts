// Who passes town news on to whom (npcs.md §5.4; Azia, 2026-12-16): each NPC starts sharing at its own friendship
// (cast `gossip.shareAt`, default UNLOCKS.gossip), sooner or later by subject (`gossip.subjects`: an NPC id, "players"
// or "self"). Disposition still shapes how they react to gossip; this only says what they'd pass on. Pure.
import { UNLOCKS, type CastFile } from '../../shared/cast.ts';

/** What a piece of news is about: an NPC (by id), a settler, or the teller themselves. */
export type GossipSubject = { kind: 'npc'; id: string } | { kind: 'player' };

/**
 * The friendship at which `cast` would pass on news about `about` (0 or above), or Infinity: a discreet or disdainful
 * NPC passes nothing on unless its cast file gives it a `shareAt` (§5.4: they don't repeat what others say). [DEFAULT]
 */
export function shareThreshold(cast: Pick<CastFile, 'id' | 'gossip'>, about: GossipSubject): number {
  if (cast.gossip.shareAt === undefined && cast.gossip.disposition !== 'gossip') return Infinity;
  const base = cast.gossip.shareAt ?? UNLOCKS.gossip;
  const key = about.kind === 'player' ? 'players' : about.id === cast.id ? 'self' : about.id;
  return Math.max(0, base + (cast.gossip.subjects?.[key] ?? 0));
}

export const sharesGossip = (
  cast: Pick<CastFile, 'id' | 'gossip'>,
  about: GossipSubject,
  friendship: number,
): boolean => friendship >= shareThreshold(cast, about);

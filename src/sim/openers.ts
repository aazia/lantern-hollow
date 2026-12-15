// NPCs start conversations (npcs.md §5.5f): when a player runs into an NPC, the NPC decides once per
// encounter whether it feels like talking. Pure: positions, times, mood and a seeded roll in; a verdict out.
import type { DayPhase } from './clock.ts';
import type { Rng } from './rng.ts';

export const OPENER = {
  /** Within this distance you've "run into" the NPC. */
  range: 3,
  /** Walk this far away before the NPC decides again (one roll per encounter). */
  resetRange: 6,
  /** The same NPC won't open with the same player again for this long. */
  cooldownMs: 10 * 60_000,
  /** If you were talking with this NPC this recently, it doesn't open again. */
  recentTalkMs: 2 * 60_000,
} as const;

export interface Temperament {
  /** 0–1: how often this NPC feels like starting a conversation. */
  sociability: number;
  /** Mood by time of day, multiplies sociability (e.g. busy lighting lamps at dusk). */
  moodByPhase: Record<DayPhase, number>;
}

export interface OpenerCheck {
  phase: DayPhase;
  npcBusyWithOther: boolean;
  msSinceLastOpener: number;
  msSinceLastTalk: number;
}

export type OpenerVerdict =
  { open: true } | { open: false; why: 'busy' | 'cooldown' | 'just_talked' | 'not_in_the_mood' };

/** Call once per encounter. Uses exactly one roll so seeded runs stay reproducible. */
export function decideOpener(t: Temperament, c: OpenerCheck, rng: Rng): OpenerVerdict {
  const roll = rng.next();
  if (c.npcBusyWithOther) return { open: false, why: 'busy' };
  if (c.msSinceLastOpener < OPENER.cooldownMs) return { open: false, why: 'cooldown' };
  if (c.msSinceLastTalk < OPENER.recentTalkMs) return { open: false, why: 'just_talked' };
  return roll < t.sociability * t.moodByPhase[c.phase]
    ? { open: true }
    : { open: false, why: 'not_in_the_mood' };
}

/**
 * Tracks encounters: returns true only on the move that brings a player into range after being out of reset
 * range (or on first sight). Kept in memory: losing it on eviction just means one extra roll.
 */
export class Encounters {
  private inside = new Map<string, boolean>();

  entered(key: string, distance: number): boolean {
    const was = this.inside.get(key) ?? false;
    if (!was && distance <= OPENER.range) {
      this.inside.set(key, true);
      return true;
    }
    if (was && distance > OPENER.resetRange) this.inside.set(key, false);
    return false;
  }

  forget(prefix: string): void {
    for (const k of this.inside.keys()) if (k.startsWith(prefix)) this.inside.delete(k);
  }
}

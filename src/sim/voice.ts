// Proximity voice (plan A, docs/design/decisions/2026-12-21-backend1-voice.md): who can hear whom. Pure: positions in,
// sets out. The server (server/core/voice.ts) keeps the sessions and sends each listener the set; the client pulls
// only those. Players only: NPCs ignore voice (Azia). Ghosts and the dead neither speak nor hear.
import { distance2d } from './movement.ts';

export const VOICE = {
  /** A speaker comes into earshot inside this many metres... */
  rangeM: 12,
  /** ...and stays in it until this far (so walking along the edge doesn't flicker). */
  leaveM: 15,
  /** Most voices one listener hears at once (each costs bandwidth). Nearest first. */
  maxHear: 6,
  /** How often the sets are recomputed. */
  tickMs: 1000,
  /** How long the report timeline is kept (no audio is ever kept). */
  logDays: 14,
  /** The one track name each player publishes; the server chooses it, never the client. */
  trackName: 'voice',
} as const;

export type VoicePerson = { id: string; x: number; z: number };

/**
 * For each person in voice, the set of others they hear now. `prev`: the last sets (for the hysteresis).
 * `blocked(a, b)`: either has blocked the other. `can(id)`: allowed to take part right now (alive, not a ghost, not
 * banned from voice). Someone who can't take part is in no set and hears nobody.
 */
export function audibleSets(
  people: readonly VoicePerson[],
  prev: ReadonlyMap<string, ReadonlySet<string>>,
  blocked: (a: string, b: string) => boolean,
  can: (id: string) => boolean,
): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const ok = people.filter((p) => can(p.id));
  for (const me of ok) {
    const had = prev.get(me.id);
    const near: { id: string; d: number }[] = [];
    for (const o of ok) {
      if (o.id === me.id || blocked(me.id, o.id)) continue;
      const d = distance2d(me, o);
      if (d <= (had?.has(o.id) ? VOICE.leaveM : VOICE.rangeM)) near.push({ id: o.id, d });
    }
    near.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
    out.set(me.id, new Set(near.slice(0, VOICE.maxHear).map((n) => n.id)));
  }
  for (const p of people) if (!out.has(p.id)) out.set(p.id, new Set());
  return out;
}

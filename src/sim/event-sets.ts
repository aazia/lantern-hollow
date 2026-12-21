// What the town project's set dressing shows, and when (content/world/event-sets.json; shared/event-sets.ts). Rules only:
// the client's drawing (src/world/eventSets.ts) asks this each frame and draws the answer.
// From the `townEvents` message (shared/messages.ts): an event that is announced or happening shows its `setup` pieces
// from its setupAt (06:00 New York on the day) until it ends, its `live` pieces from its start, and the floated
// lanterns in its last minutes. One done or fizzled shows nothing; `always` pieces are part of the place and always show.
import type { EventSet, SetPhase } from '../../shared/event-sets.ts';

/** The part of a `townEvents` entry these rules read. */
export interface EventTimes {
  kind: string;
  state: 'announced' | 'happening' | 'done' | 'fizzled';
  setupAt: number;
  startsAt: number;
  endsAt: number;
}

export interface SetShown {
  /** The phases showing now (`always` always). */
  phases: ReadonlySet<SetPhase>;
  /** The floated lanterns: how far through their minutes (0 to 1), or null when they aren't out. */
  float: number | null;
}

const ALWAYS: ReadonlySet<SetPhase> = new Set<SetPhase>(['always']);

/** What each set shows at `now` (ms, the server's clock), given the events the server sent. */
export function setsShown(
  sets: readonly EventSet[],
  events: readonly EventTimes[],
  now: number,
): Map<string, SetShown> {
  const out = new Map<string, SetShown>();
  for (const s of sets) {
    const phases = new Set<SetPhase>(ALWAYS);
    let float: number | null = null;
    for (const e of events) {
      if (e.kind !== s.kind || (e.state !== 'announced' && e.state !== 'happening')) continue;
      if (now < e.setupAt || now >= e.endsAt) continue;
      phases.add('setup');
      if (now >= e.startsAt) phases.add('live');
      if (s.float && now >= e.startsAt) {
        const ms = s.float.minutes * 60_000,
          from = Math.max(e.startsAt, e.endsAt - ms);
        if (now >= from) float = Math.min(1, (now - from) / Math.max(1, e.endsAt - from));
      }
    }
    out.set(s.kind, { phases, float });
  }
  return out;
}

/** Where floated lantern `i` of `count` is, `secs` after it was let go: along the bank it set off from, then
 *  downstream (−z) at `speed`, following the stream's middle (`centreX(z)`) as it bends and easing toward it. Plain numbers, no randomness:
 *  each lantern's start and wobble come from its index. */
export function floatAt(
  bank: readonly (readonly [number, number])[],
  i: number,
  count: number,
  secs: number,
  speed: number,
  centreX: (z: number) => number,
): { x: number; z: number; bob: number } {
  // spread along the bank's polyline
  const t = count <= 1 ? 0.5 : i / (count - 1);
  const seg = Math.min(bank.length - 2, Math.floor(t * (bank.length - 1)));
  const u = t * (bank.length - 1) - seg;
  const [ax, az] = bank[seg] ?? [0, 0],
    [bx, bz] = bank[seg + 1] ?? [ax, az];
  const x0 = ax + (bx - ax) * u,
    z0 = az + (bz - az) * u;
  const t1 = Math.max(0, secs);
  const z = z0 - speed * t1;
  // its offset from the middle of the stream, kept as the river bends, shrinking as the current takes it
  const pull = 1 - Math.exp(-t1 / 120);
  const off = (x0 - centreX(z0)) * (1 - 0.8 * pull);
  const wob = Math.sin(t1 * 0.05 + i * 2.39996) * 0.5 * pull;
  const x = centreX(z) + off + wob;
  return { x, z, bob: Math.sin(secs * 1.3 + i * 1.7) * 0.03 };
}

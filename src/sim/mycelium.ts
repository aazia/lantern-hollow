// The mycelium (docs/design/drafts/mycelium.md; Azia, v1): mushroom patches linked underground. A patch holds a few
// caps; picking takes one. Picked bare, it tells its links "we're being taken": they fruit less and regrow slower for
// a while (stress). A flush is a fruiting wave that starts at one patch (a species' season opening, a creature that
// fell nearby) and spreads one link at a time. Pure and timestamp-based (no timers), so fast-forward works; the
// seeded stream picks a season's first patch. Numbers: `network` in content/rules/fungi.json.
import { createRng } from './rng.ts';
import { hollowTime } from './clock.ts';
import type { Refills } from './skills/scavenging.ts';
import { monthNY, upAgainAt, type FungusDef, type FungusKnowledge, type Fungi } from './fungi.ts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Caps on a patch as of `at` (regrowth since then is worked out on read). Missing: full. */
export interface Patch {
  caps: number;
  at: number;
}
export interface Stress {
  level: number;
  until: number;
}
export interface Flush {
  species: string;
  origin: string;
  startedAt: number;
  cause: 'season' | 'creature';
}

/** WorldSurvival.mycelium (optional in storage: missing is a quiet network). */
export interface Mycelium {
  patches: Record<string, Patch>;
  stress: Record<string, Stress>;
  flushes: Flush[];
  /** When each species last began a flush (for the cooldown). */
  lastFlush: Record<string, number>;
  /** The season each species last flushed for ("2026-07"): once a season. */
  seasons: Record<string, string>;
}

export const noMycelium = (): Mycelium => ({
  patches: {},
  stress: {},
  flushes: [],
  lastFlush: {},
  seasons: {},
});

/** Spots reachable from `from` along links, with their hop count (from itself: 0). */
export function hopsFrom(fg: Fungi, from: string, max: number): Map<string, number> {
  const out = new Map<string, number>([[from, 0]]);
  let ring = [from];
  for (let h = 1; h <= max && ring.length; h++) {
    const next: string[] = [];
    for (const id of ring)
      for (const n of fg.links.get(id) ?? [])
        if (!out.has(n)) {
          out.set(n, h);
          next.push(n);
        }
    ring = next;
  }
  return out;
}

export function stressLevel(m: Mycelium | undefined, spotId: string, now: number): number {
  const s = m?.stress[spotId];
  return s && s.until > now ? s.level : 0;
}

const flushEnd = (fg: Fungi, f: Flush) =>
  f.startedAt + (fg.network.flush.maxHops + 1) * fg.network.flush.hopH * HOUR;

/** The flush passing over this spot now, if any. */
export function flushAt(m: Mycelium | undefined, fg: Fungi, spotId: string, now: number): Flush | undefined {
  const spot = fg.spots.find((s) => s.id === spotId);
  if (!m || !spot) return undefined;
  const { hopH, maxHops } = fg.network.flush;
  for (const f of m.flushes) {
    if (f.species !== spot.species || now < f.startedAt || now >= flushEnd(fg, f)) continue;
    const reach = Math.min(maxHops, Math.floor((now - f.startedAt) / (hopH * HOUR)));
    const d = hopsFrom(fg, f.origin, reach).get(spotId);
    if (d !== undefined) return f;
  }
  return undefined;
}

/** A flush of this species going on anywhere now. */
export function flushOf(m: Mycelium | undefined, fg: Fungi, species: string, now: number): Flush | undefined {
  return m?.flushes.find((f) => f.species === species && now >= f.startedAt && now < flushEnd(fg, f));
}

const stressShare = (fg: Fungi, level: number) =>
  Math.min(level, fg.network.stress.maxStack) / fg.network.stress.maxStack;

/** How many caps this patch can hold now (stress lowers it, a flush raises it). */
export function maxCaps(
  m: Mycelium | undefined,
  fg: Fungi,
  f: FungusDef,
  spotId: string,
  now: number,
): number {
  const share = stressShare(fg, stressLevel(m, spotId, now));
  const base = Math.max(1, Math.round(f.cluster.max * (1 - (1 - fg.network.stress.capsX) * share)));
  return base + (flushAt(m, fg, spotId, now) ? fg.network.flush.extraCaps : 0);
}

/** How long one cap takes to grow back (stress slows it, a flush speeds it). */
export function capMs(m: Mycelium | undefined, fg: Fungi, f: FungusDef, spotId: string, now: number): number {
  return ((f.regrowH * HOUR) / f.cluster.max) * regrowFactor(m, fg, spotId, now);
}

function regrowFactor(m: Mycelium | undefined, fg: Fungi, spotId: string, now: number): number {
  const stress = 1 + (fg.network.stress.regrowX - 1) * stressShare(fg, stressLevel(m, spotId, now));
  return stress * (flushAt(m, fg, spotId, now) ? fg.network.flush.refillX : 1);
}

/** Caps on the patch now. Picked bare (`refills` not passed yet): none. */
export function capsNow(
  m: Mycelium | undefined,
  fg: Fungi,
  f: FungusDef,
  spotId: string,
  refills: Refills,
  now: number,
): number {
  if ((refills[spotId] ?? 0) > now) return 0;
  const max = maxCaps(m, fg, f, spotId, now);
  const p = m?.patches[spotId];
  if (!p || p.caps <= 0) return max;
  return Math.min(max, p.caps + Math.floor((now - p.at) / capMs(m, fg, f, spotId, now)));
}

/**
 * Take one cap. The last one leaves the patch bare: it waits its (stressed) regrow time, and tells its links.
 * Returns the new state, or `empty` when there's nothing to take.
 */
export function takeCap(
  m: Mycelium | undefined,
  fg: Fungi,
  f: FungusDef,
  spotId: string,
  refills: Refills,
  now: number,
): { mycelium: Mycelium; refills: Refills; bare: boolean } | { error: 'empty' } {
  const cur = m ?? noMycelium();
  const caps = capsNow(cur, fg, f, spotId, refills, now);
  if (caps < 1) return { error: 'empty' };
  const left = caps - 1;
  if (left > 0) {
    // Keep the part-grown next cap: the clock restarts only from the last whole cap.
    const p = cur.patches[spotId];
    const per = capMs(cur, fg, f, spotId, now);
    const at = p && p.caps > 0 && caps < maxCaps(cur, fg, f, spotId, now) ? now - ((now - p.at) % per) : now;
    return {
      mycelium: { ...cur, patches: { ...cur.patches, [spotId]: { caps: left, at } } },
      refills,
      bare: false,
    };
  }
  const stressed = strip(cur, fg, spotId, now);
  const wait = f.regrowH * HOUR * regrowFactor(stressed, fg, spotId, now);
  return {
    mycelium: { ...stressed, patches: { ...stressed.patches, [spotId]: { caps: 0, at: now } } },
    refills: { ...refills, [spotId]: upAgainAt(f, now + Math.round(wait)) },
    bare: true,
  };
}

/** "We're being taken": stress on the stripped patch and its links, less with each hop; stacks to a limit. */
export function strip(m: Mycelium, fg: Fungi, spotId: string, now: number): Mycelium {
  const { hours, hops, perHop, maxStack } = fg.network.stress;
  const stress: Record<string, Stress> = {};
  for (const [id, s] of Object.entries(m.stress)) if (s.until > now) stress[id] = s;
  for (const [id, h] of hopsFrom(fg, spotId, hops)) {
    const add = perHop ** h;
    if (add <= 0) continue;
    const had = stress[id];
    stress[id] = {
      level: Math.min(maxStack, (had?.level ?? 0) + add),
      until: Math.max(had?.until ?? 0, now + hours * HOUR),
    };
  }
  return { ...m, stress };
}

/** Begin a flush at `origin`, within the limits (per species, the whole hollow, cooldown; never a stressed patch). */
export function startFlush(
  m: Mycelium | undefined,
  fg: Fungi,
  origin: string,
  now: number,
  cause: Flush['cause'],
): Mycelium | null {
  const cur = m ?? noMycelium();
  const spot = fg.spots.find((s) => s.id === origin);
  if (!spot?.at || spot.at.world !== 'land') return null;
  const { perSpeciesMax, hollowMax, cooldownH } = fg.network.flush;
  const live = cur.flushes.filter((f) => now < flushEnd(fg, f));
  if (live.filter((f) => f.species === spot.species).length >= perSpeciesMax) return null;
  if (live.length >= hollowMax) return null;
  const last = cur.lastFlush[spot.species];
  if (last !== undefined && now - last < cooldownH * HOUR) return null;
  if (stressLevel(cur, origin, now) > 0) return null;
  return {
    ...cur,
    flushes: [...live, { species: spot.species, origin, startedAt: now, cause }],
    lastFlush: { ...cur.lastFlush, [spot.species]: now },
  };
}

const prevMonth = (mo: number) => (mo === 1 ? 12 : mo - 1);

/**
 * The first days of a species' season start a flush at one of its patches (seeded by species and season, so the
 * same everywhere and in replays). Called hourly; once a season per species, retried while the limits block it.
 */
export function seasonFlushes(m: Mycelium | undefined, fg: Fungi, now: number): Mycelium | undefined {
  let cur = m;
  const day = hollowTime(now).dayKey;
  const mo = monthNY(now);
  const dom = Number(day.slice(8, 10));
  for (const f of fg.species.values()) {
    if (f.months.length >= 12 || !f.months.includes(mo) || f.months.includes(prevMonth(mo))) continue;
    if (dom > fg.network.flush.seasonDays) continue;
    const key = day.slice(0, 7);
    if (cur?.seasons[f.id] === key) continue;
    const spots = fg.spots
      .filter((s) => s.species === f.id && s.at?.world === 'land' && stressLevel(cur, s.id, now) === 0)
      .map((s) => s.id)
      .sort();
    if (!spots.length) continue;
    const origin = spots[Math.floor(createRng(`flush:${f.id}:${key}`).next() * spots.length)];
    if (!origin) continue;
    const next = startFlush(cur, fg, origin, now, 'season');
    if (next) cur = { ...next, seasons: { ...next.seasons, [f.id]: key } };
  }
  return cur;
}

/** A creature fell here (a hunt): the nearest in-season patch within reach may begin a flush. */
export function creatureFell(
  m: Mycelium | undefined,
  fg: Fungi,
  at: { x: number; z: number },
  now: number,
): Mycelium | undefined {
  const mo = monthNY(now);
  const near = fg.spots
    .flatMap((s) =>
      s.at?.world === 'land' && fg.species.get(s.species)?.months.includes(mo)
        ? [{ id: s.id, d: Math.hypot(s.at.x - at.x, s.at.z - at.z) }]
        : [],
    )
    .filter((s) => s.d <= fg.network.flush.deathM)
    .sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  for (const s of near) {
    const next = startFlush(m, fg, s.id, now, 'creature');
    if (next) return next;
  }
  return m;
}

/** What the `fungi` message says about a spot: how stressed (1–3), and whether a flush is on it. */
export function spotState(
  m: Mycelium | undefined,
  fg: Fungi,
  spotId: string,
  now: number,
): { stressed?: 1 | 2 | 3; flush?: true } {
  const lvl = stressLevel(m, spotId, now);
  const stressed =
    lvl > 0 ? (Math.min(3, Math.max(1, Math.ceil(stressShare(fg, lvl) * 3))) as 1 | 2 | 3) : undefined;
  return { ...(stressed && { stressed }), ...(flushAt(m, fg, spotId, now) && { flush: true as const }) };
}

/** Drop what's over (stress, flushes, seasons stay small). Patches stay: at most one per spot. */
export function tidy(m: Mycelium | undefined, fg: Fungi, now: number): Mycelium | undefined {
  if (!m) return m;
  const stress: Record<string, Stress> = {};
  for (const [id, s] of Object.entries(m.stress)) if (s.until > now) stress[id] = s;
  return { ...m, stress, flushes: m.flushes.filter((f) => now < flushEnd(fg, f)) };
}

// ---- Hank notices ----------------------------------------------------------------------------------------------

/** A settler picked a patch bare: remembered for a day. */
export function recordStrip(k: FungusKnowledge | undefined, now: number): FungusKnowledge {
  const cur = k ?? { known: [], hunch: {} };
  return { ...cur, stripped: [...(cur.stripped ?? []).filter((t) => now - t < DAY), now] };
}

export const strippedToday = (k: FungusKnowledge | undefined, now: number): number =>
  (k?.stripped ?? []).filter((t) => now - t < DAY).length;

/** Hank's banked remark in an answer, at most once a day: `again` from the third patch stripped bare in a day. */
export function overpickDue(k: FungusKnowledge | undefined, now: number): 'last' | 'again' | null {
  const n = strippedToday(k, now);
  if (!n || (k?.toldAt !== undefined && now - k.toldAt < DAY)) return null;
  return n >= 3 ? 'again' : 'last';
}

/** Hank's talk turn gets the note (OVERPICK_NOTE), at most once a day, after they've stripped one bare. */
export const noteDue = (k: FungusKnowledge | undefined, now: number): boolean =>
  strippedToday(k, now) > 0 && (k?.notedAt === undefined || now - k.notedAt >= DAY);

/**
 * The trusted, code-made line for Hank's turn (§15) when they've been stripping patches: names nothing. Backend1
 * records it in the v5 batch (tools/sim/talk.ts).
 */
export const OVERPICK_NOTE =
  "They've been taking every last cap from the mushroom patches lately; you may tell them, in your own words, to leave some.";

/** `{days}` in Hank's flush lines: how long ago it began. */
export function daysWord(ms: number): string {
  if (ms < DAY) return 'today';
  if (ms < 2 * DAY) return 'yesterday';
  if (ms < 3 * DAY) return 'two days back';
  return 'three days back';
}

/** `{place}`: the named place nearest a spot, to read after "by" ("by the river"). */
export function placeWord(
  at: { x: number; z: number },
  places: readonly { name: string; x: number; z: number }[],
): string {
  const p = [...places].sort(
    (a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z),
  )[0];
  if (!p) return 'here';
  return p.name
    .replace(/\s*\(.*?\)\s*/g, ' ')
    .trim()
    .replace(/^The /, 'the ');
}

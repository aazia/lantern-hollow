// The town project's events (docs/design/specs/town-project-v1.md): a lantern evening, a reading circle, a river
// swim, one after another and round again. Pure: when the next one is, what to call its time, who came, how it
// ended. The server (server/core/town-events.ts) keeps the state and runs the gathering.
import { z } from 'zod';
import type { XZ } from '../core/collide.ts';
import { hollowTime, localHour, startOfHollowDay } from './clock.ts';
import { TOWN_EVENTS } from './config.ts';
import type { Rng } from './rng.ts';

const DAY = 86_400_000;

const Kind = z.strictObject({
  /** Lower case, mid-sentence: "lantern evening". */
  name: z.string().min(1),
  /** A places.json id. */
  place: z.string().min(1),
  /** New York hour it starts (6.5 = 06:30). */
  startHour: z.number().min(0).max(23.5),
  minutes: z.number().int().positive(),
  sessions: z.number().int().min(1).max(5),
  /** Days between sessions (several evenings). */
  everyDays: z.number().int().positive().optional(),
  /** An items.json id: what each player who came takes home. */
  keepsake: z.string().min(1),
});

export const TownEventsFile = z
  .strictObject({
    $comment: z.string().optional(),
    chain: z.array(z.string().min(1)).min(1),
    kinds: z.record(z.string(), Kind),
  })
  .superRefine((f, ctx) => {
    for (const k of f.chain)
      if (!f.kinds[k]) ctx.addIssue({ code: 'custom', message: `chain names ${k}, which has no kind` });
    for (const [id, k] of Object.entries(f.kinds))
      if (k.sessions > 1 && !k.everyDays)
        ctx.addIssue({ code: 'custom', message: `${id}: several sessions need everyDays` });
  });
export type TownEventsFile = z.infer<typeof TownEventsFile>;
export type TownEventKind = z.infer<typeof Kind>;

export type TownEventState = 'announced' | 'happening' | 'done' | 'fizzled';

export interface Session {
  startsAt: number;
  endsAt: number;
}

/** `hour` (New York) on the New York day containing `dayMs`. Corrected for the clock changes. */
export function atLocal(dayMs: number, hour: number): number {
  const guess = startOfHollowDay(dayMs) + hour * 3_600_000;
  const drift = localHour(guess) - hour; // ±1 h on a clock-change day
  return guess - Math.round(drift * 60) * 60_000;
}

/** The kind after `last` in the chain (the first when nothing has happened yet). */
export function nextKind(
  f: TownEventsFile,
  last: string | null,
  placed: (place: string) => boolean = () => true,
): string | null {
  const i = last === null ? -1 : f.chain.indexOf(last);
  for (let n = 1; n <= f.chain.length; n++) {
    const k = f.chain[(i + n) % f.chain.length] as string;
    if (placed(f.kinds[k]?.place ?? '')) return k;
  }
  return null;
}

/**
 * When the next event's evenings are: no sooner than `spacingDays` (seeded in the range) after the last ended, and
 * announced at least `announceDays` ahead of now; at the kind's hour; later evenings `everyDays` apart.
 */
export function planSessions(k: TownEventKind, lastEndedAt: number | null, now: number, rng: Rng): Session[] {
  const [lo, hi] = TOWN_EVENTS.spacingDays;
  const gapDays = lo + Math.floor(rng.next() * (hi - lo + 1));
  const earliest = Math.max(
    lastEndedAt === null ? now : lastEndedAt + gapDays * DAY,
    now + TOWN_EVENTS.announceDays * DAY,
  );
  let start = atLocal(earliest, k.startHour);
  if (start < earliest) start = atLocal(earliest + DAY, k.startHour);
  return Array.from({ length: k.sessions }, (_, i) => {
    const s = i === 0 ? start : atLocal(start + i * (k.everyDays ?? 1) * DAY + 3_600_000, k.startHour);
    return { startsAt: s, endsAt: s + k.minutes * 60_000 };
  });
}

const WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long' });

/**
 * When it is, as people say it in New York time: "tonight", "tomorrow evening", "on Friday evening", "at dawn
 * tomorrow", "at dawn on Sunday".
 */
export function whenPhrase(startsAt: number, now: number): string {
  const dawn = localHour(startsAt) < 9;
  const days = Math.round((startOfHollowDay(startsAt) - startOfHollowDay(now)) / DAY);
  if (dawn)
    return days <= 0
      ? 'at dawn today'
      : days === 1
        ? 'at dawn tomorrow'
        : `at dawn on ${WEEKDAY.format(startsAt)}`;
  return days <= 0 ? 'tonight' : days === 1 ? 'tomorrow evening' : `on ${WEEKDAY.format(startsAt)} evening`;
}

/** "18 December": the date a keepsake carries, New York. */
export function eventDate(ms: number): string {
  const [, m, d] = hollowTime(ms).dayKey.split('-').map(Number);
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return `${d} ${months[(m ?? 1) - 1]}`;
}

/** The season, for the chain's next round (a winter lantern evening isn't a summer one). Northern, by month. */
export function seasonOf(ms: number): 'winter' | 'spring' | 'summer' | 'autumn' {
  const m = Number(hollowTime(ms).dayKey.split('-')[1]);
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}

/**
 * The trusted line an NPC's turn carries in the days before (spec §2: "There's a lantern evening on Friday"). Code-
 * made from the kind's name and a place name: nothing about any player.
 */
export function mentionLine(kindName: string, placeName: string, when: string): string {
  return `Coming up in the hollow: a ${kindName} ${when}, at ${placeName}. You know about it and you're going. Mention it only if it fits; don't push it.`;
}

/** It happened if enough players came to any one evening; else it fizzled (Azia: two players or it fizzles). */
export function outcome(playersPerSession: readonly number[]): 'done' | 'fizzled' {
  return playersPerSession.some((n) => n >= TOWN_EVENTS.minPlayers) ? 'done' : 'fizzled';
}

/** Where `n` NPCs stand round a place, facing it. */
export function ringSpots(at: XZ, n: number, r: number = TOWN_EVENTS.ringM): XZ[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / Math.max(1, n);
    return { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r };
  });
}

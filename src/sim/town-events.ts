// The town project's events (docs/design/specs/town-project-v1.md): a lantern evening, a reading circle, a river
// swim, one after another and round again. Pure: when the next one is, what to call its time, who came, how it
// ended. The server (server/core/town-events.ts) keeps the state and runs the gathering.
import { z } from 'zod';
import type { EventLinesFile } from '../../shared/cast.ts';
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

// ---- The people layer: characters' words for each event (content/cast/events/; EventLinesFile, EventSharedFile) ----

export type Phase = 'arrive' | 'beat' | 'leave';

export interface EventLine {
  npcId: string;
  /** Who it's said to: the place's first NPC, or itself (clients draw the bubble over `npcId`). */
  toNpcId: string;
  text: string;
}

/** Fill {slots} in one pass: a value is never read as a pattern or filled again. Unknown slots stay as they are. */
export function fillSlots(line: string, slots: Readonly<Record<string, string>>): string {
  return line.replace(/\{([A-Za-z]+)\}/g, (all, k: string) => slots[k] ?? all);
}

/** "Kip", "Kip and Mo", "Kip, Mo and Ana": names already cleaned (npcTurn cleanName). */
export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Which of several evenings this is, for the reading circle's per-evening lines. */
export function eveningOf(i: number, of: number): 'first' | 'middle' | 'last' {
  return i === 0 ? 'first' : i >= of - 1 ? 'last' : 'middle';
}

/**
 * What the NPCs there say at one moment of a gathering, in town order. The beat can be replaced by the evening's own
 * line (perEvening); Lune's beat at the lantern evening is followed by the song. A line that needs {name} with no player there is
 * left out; {name} is the first player there, already cleaned.
 */
export function gatheringLines(
  f: EventLinesFile,
  phase: Phase,
  present: readonly string[],
  o: { evening: number; of: number; players: readonly string[]; text?: string },
): EventLine[] {
  const first = present[0] ?? '';
  const ev = eveningOf(o.evening, o.of);
  const out: EventLine[] = [];
  for (const npc of present) {
    let line = f.atEvent[npc]?.[phase];
    const own = phase === 'beat' ? f.perEvening?.find((p) => p.npc === npc && p.evening === ev) : undefined;
    if (own) line = own.line;
    // Lune's beat at the lantern evening is the song's intro; the verse follows it.
    const lines = [line, phase === 'beat' && !own && npc === 'lune' ? f.song : undefined];
    for (const l of lines) {
      if (!l) continue;
      if (/\{name\}/.test(l) && o.players.length === 0) continue;
      if (/\{text\}/.test(l) && !o.text) continue;
      out.push({
        npcId: npc,
        toNpcId: npc === first ? (present[1] ?? npc) : first,
        text: fillSlots(l, { name: o.players[0] ?? '', text: o.text ?? '' }),
      });
    }
  }
  return out;
}

/** The NPC's own words about an event coming up, for its turn (trusted: characters' line, code-filled). */
export function ownMention(
  f: EventLinesFile,
  npcId: string,
  slots: { when: string; place: string; text?: string },
): string | undefined {
  const line = f.mentions[npcId];
  if (!line || (/\{text\}/.test(line) && !slots.text)) return undefined;
  return fillSlots(line, { when: slots.when, place: slots.place, text: slots.text ?? '' });
}

/** A Forum piece split into its capitals headline and the rest ("LANTERNS ON THE RIVER. Last night…"). */
export function splitPiece(piece: string): { headline: string; body: string } {
  const m = /^([A-Z0-9][A-Z0-9 ,'’:-]+[.!?])\s+([\s\S]+)$/.exec(piece);
  return m
    ? { headline: (m[1] as string).replace(/[.]$/, ''), body: m[2] as string }
    : { headline: 'In town', body: piece };
}

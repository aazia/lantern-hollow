// The one place where real time becomes hollow time (§20.11). The world clock is real New York time.
// sim/ never reads the system clock: callers pass a Clock (real on the server, fake in tests and fast-forward).

export interface Clock {
  /** Milliseconds since the Unix epoch (UTC). */
  now(): number;
}

export const ZONE = 'America/New_York';

export interface HollowTime {
  /** Local calendar day in New York, `YYYY-MM-DD`: one in-game day. */
  dayKey: string;
  hour: number;
  minute: number;
  phase: DayPhase;
}

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function hollowTime(ms: number): HollowTime {
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(new Date(ms))) parts[p.type] = p.value;
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);
  return {
    dayKey: `${parts.year}-${parts.month}-${parts.day}`,
    hour,
    minute,
    phase: phaseAt(hour + minute / 60),
  };
}

/** When this New York day began (local midnight), for per-day caps. On the two clock-change days it can be off by an
 *  hour, which only shifts when a daily cap resets. */
export function startOfHollowDay(ms: number): number {
  const t = hollowTime(ms);
  return ms - (t.hour * 60 + t.minute) * 60_000 - (ms % 60_000);
}

/** Placeholder phase starts by local hour. P11 replaces this with real sunrise/sunset for New York. */
const PHASE_STARTS: Readonly<Record<DayPhase, number>> = { dawn: 5.5, day: 7.5, dusk: 17.5, night: 19.5 };

export function phaseAt(localHour: number): DayPhase {
  if (localHour >= PHASE_STARTS.dawn && localHour < PHASE_STARTS.day) return 'dawn';
  if (localHour >= PHASE_STARTS.day && localHour < PHASE_STARTS.dusk) return 'day';
  if (localHour >= PHASE_STARTS.dusk && localHour < PHASE_STARTS.night) return 'dusk';
  return 'night';
}

/** Named points on the day: each phase's start, plus noon and midnight. Content uses these, never raw hours. */
export const CLOCK_MARKS = ['dawn', 'day', 'noon', 'dusk', 'night', 'midnight'] as const;
export type ClockMark = (typeof CLOCK_MARKS)[number];

/** The local hour (0–24) a mark falls at. */
export function markHour(mark: ClockMark): number {
  return mark === 'noon' ? 12 : mark === 'midnight' ? 0 : PHASE_STARTS[mark];
}

/** Whether a local hour is in [from, to), wrapping past midnight when `to` comes before `from`. */
export function inWindow(localHour: number, w: { from: ClockMark; to: ClockMark }): boolean {
  const a = markHour(w.from);
  const b = markHour(w.to);
  return a <= b ? localHour >= a && localHour < b : localHour >= a || localHour < b;
}

/** `hour` (New York, may be fractional) on the New York day containing `dayMs`, corrected on the clock-change days. */
export function atNewYork(dayMs: number, hour: number): number {
  const guess = startOfHollowDay(dayMs) + hour * 3_600_000;
  const drift = localHour(guess) - hour; // ±1 h on a clock-change day
  return guess - Math.round(drift * 60) * 60_000;
}

/** The local hour now, with minutes, in New York. */
export const localHour = (ms: number): number => {
  const t = hollowTime(ms);
  return t.hour + t.minute / 60;
};

/** The first time at or after `ms` that the clock reaches `mark`. On the two clock-change days it can be off by an
 *  hour (like startOfHollowDay). */
export function nextMark(ms: number, mark: ClockMark): number {
  const ahead = (markHour(mark) - localHour(ms) + 24) % 24;
  return Math.max(ms, ms - (ms % 60_000) + Math.round(ahead * 3_600_000));
}

/**
 * Hours elapsed between two instants. Always computed from UTC milliseconds, never from local wall-clock
 * readings, so the spring-forward missing hour and the fall-back repeated hour can't skip or double-count
 * hunger, growth or ageing (§20.11).
 */
export function elapsedHours(fromMs: number, toMs: number): number {
  return Math.max(0, toMs - fromMs) / 3_600_000;
}

/** A clock that only moves when told to: tests and the fast-forward runner. */
export function manualClock(startMs: number): Clock & { advance(ms: number): void; set(ms: number): void } {
  let t = startMs;
  return { now: () => t, advance: (ms) => void (t += ms), set: (ms) => void (t = ms) };
}

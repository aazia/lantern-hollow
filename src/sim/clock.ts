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

/** Placeholder phases by local hour. P11 replaces this with real sunrise/sunset for New York. */
export function phaseAt(localHour: number): DayPhase {
  if (localHour >= 5.5 && localHour < 7.5) return 'dawn';
  if (localHour >= 7.5 && localHour < 17.5) return 'day';
  if (localHour >= 17.5 && localHour < 19.5) return 'dusk';
  return 'night';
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

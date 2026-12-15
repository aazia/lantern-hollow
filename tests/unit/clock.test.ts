import { describe, expect, it } from 'vitest';
import { elapsedHours, hollowTime } from '../../src/sim/clock.ts';

const H = 3_600_000;

describe('hollow time (America/New_York)', () => {
  it('converts UTC to New York local time', () => {
    // 2026-12-15 23:30 UTC = 18:30 EST
    const t = hollowTime(Date.UTC(2026, 11, 15, 23, 30));
    expect(t).toMatchObject({ dayKey: '2026-12-15', hour: 18, minute: 30, phase: 'dusk' });
  });

  it('spring forward: 01:30 → 03:30 local is one real hour, not two', () => {
    // 2026-03-08: clocks jump 02:00 EST → 03:00 EDT. 06:30 UTC = 01:30 EST; 07:30 UTC = 03:30 EDT.
    const a = Date.UTC(2026, 2, 8, 6, 30),
      b = Date.UTC(2026, 2, 8, 7, 30);
    expect(hollowTime(a).hour).toBe(1);
    expect(hollowTime(b).hour).toBe(3);
    expect(elapsedHours(a, b)).toBe(1);
  });

  it('fall back: the repeated 01:xx hour still counts as real time', () => {
    // 2026-11-01: 02:00 EDT → 01:00 EST. 05:30 UTC = 01:30 EDT; 06:30 UTC = 01:30 EST.
    const a = Date.UTC(2026, 10, 1, 5, 30),
      b = Date.UTC(2026, 10, 1, 6, 30);
    expect(hollowTime(a).hour).toBe(1);
    expect(hollowTime(b).hour).toBe(1);
    expect(elapsedHours(a, b)).toBe(1);
  });

  it('the fall-back day lasts 25 real hours and the spring-forward day 23', () => {
    const dayLength = (y: number, m: number, d: number): number => {
      // find local midnights by scanning hours
      let start = Date.UTC(y, m, d, 0);
      while (
        hollowTime(start).dayKey !== `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      )
        start += H;
      let end = start;
      while (hollowTime(end).dayKey === hollowTime(start).dayKey) end += H;
      return elapsedHours(start, end);
    };
    expect(dayLength(2026, 10, 1)).toBe(25);
    expect(dayLength(2026, 2, 8)).toBe(23);
  });

  it('never counts negative time', () => {
    expect(elapsedHours(10, 5)).toBe(0);
  });
});

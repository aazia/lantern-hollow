import { describe, expect, it } from 'vitest';
import { clockText, isDay } from '../../src/ui/clockFace.ts';

describe("the hollow's clock", () => {
  it("shows New York time, whatever the browser's own zone is", () => {
    // 2026-12-21 02:42 UTC is 9:42 PM the evening before in New York (EST)
    expect(clockText(new Date('2026-12-21T02:42:00Z'))).toEqual({ time: '9:42', ampm: 'PM' });
    expect(clockText(new Date('2026-07-01T13:05:00Z'))).toEqual({ time: '9:05', ampm: 'AM' }); // EDT in summer
  });
  it('has a sun from six in the morning to six at night, and a moon the rest', () => {
    expect([5, 6, 12, 17, 18, 23].map((h) => isDay(h))).toEqual([false, true, true, true, false, false]);
  });
});

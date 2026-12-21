// What the clock says: pure, so a test can run it anywhere.

const clockFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/New_York',
});
/** "9:42 PM" as the hollow's clock shows it (New York). */
export function clockText(d = new Date()): { time: string; ampm: string } {
  const parts = clockFormat.formatToParts(d);
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '';
  return { time: `${get('hour')}:${get('minute')}`, ampm: get('dayPeriod') };
}
/** Day is six in the morning to six at night, as everywhere else (src/npc/townsfolk.ts isNight). */
export const isDay = (hour: number): boolean => hour >= 6 && hour < 18;

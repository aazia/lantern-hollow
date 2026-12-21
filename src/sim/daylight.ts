// The hollow's look by New York hour (content/world/look.json): a table of whole-look palettes at some hours, blended
// smoothly in between. Pure: the hour comes in; the render adapter (src/render/daylight.ts) paints what comes out.
// (The file's shape is checked by tests/unit/daylight.test.ts.)
import LOOK from '../../content/world/look.json' with { type: 'json' };

export type LookPalette = (typeof LOOK.looks)['night'];
type Key = { hour: number; look: string };
const LOOKS = LOOK as unknown as { keys: Key[]; looks: Record<string, LookPalette> };
export { LOOKS };
export const LOOK_NAMES = Object.keys(LOOKS.looks);

const smooth = (t: number): number => t * t * (3 - 2 * t);
const part = (h: string, i: number): number => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
const hexOf = (c: number[]): string =>
  '#' +
  c
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const mixHex = (a: string, b: string, t: number): string =>
  hexOf([0, 1, 2].map((i) => part(a, i) + (part(b, i) - part(a, i)) * t));

/** Two palettes blended: t 0 is a, 1 is b. */
export function blendLooks(a: LookPalette, b: LookPalette, t: number): LookPalette {
  const out: Record<string, unknown> = {};
  const from = a as unknown as Record<string, number | string | number[]>;
  const to = b as unknown as Record<string, number | string | number[]>;
  for (const k of Object.keys(from)) {
    const x = from[k];
    const y = to[k];
    if (typeof x === 'number' && typeof y === 'number') out[k] = x + (y - x) * t;
    else if (typeof x === 'string' && typeof y === 'string') out[k] = mixHex(x, y, t);
    else if (Array.isArray(x) && Array.isArray(y)) out[k] = x.map((v, i) => v + ((y[i] ?? v) - v) * t);
    else throw new Error(`look.json: "${k}" is not the same kind in both looks`);
  }
  return out as unknown as LookPalette;
}

const named = (name: string): LookPalette => {
  const l = LOOKS.looks[name];
  if (!l) throw new Error(`look.json: no look "${name}"`);
  return l;
};

/** The look at a New York hour (0 to 24, fractions allowed). */
export function lookAt(hour: number): LookPalette {
  const h = ((hour % 24) + 24) % 24;
  const keys = LOOKS.keys;
  for (let i = 0; i + 1 < keys.length; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (!a || !b || h < a.hour || h > b.hour) continue;
    const t = b.hour > a.hour ? smooth((h - a.hour) / (b.hour - a.hour)) : 0;
    return blendLooks(named(a.look), named(b.look), t);
  }
  return named(keys[keys.length - 1]?.look ?? 'night');
}

/** The hour in New York for an instant, with minutes as a fraction. */
export function etHour(d: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
    timeZone: 'America/New_York',
  }).formatToParts(d);
  const get = (t: string): number => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') + get('minute') / 60;
}

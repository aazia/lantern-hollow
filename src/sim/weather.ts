// Weather, as little as the mushrooms need (plan B3): whether it is raining, in three-hour blocks drawn from a seeded
// stream per New York day, so every client and every restart agrees and nothing is stored. `wet`: raining now or in
// the block before (the ground is still wet). The client may draw rain from `raining`; the rules use `wet`.
import { hollowTime } from './clock.ts';
import { createRng } from './rng.ts';

/** Hours in one weather block. */
export const BLOCK_H = 3;
/** Chance a block is rain. [DEFAULT, Azia to confirm] */
export const RAIN_CHANCE = 0.22;

export type Weather = { raining: boolean; wet: boolean };

function blockRain(dayKey: string, block: number): boolean {
  return createRng(`weather:${dayKey}:${block}`).chance(RAIN_CHANCE);
}

export function weatherAt(ms: number): Weather {
  const t = hollowTime(ms);
  const block = Math.floor(t.hour / BLOCK_H);
  const raining = blockRain(t.dayKey, block);
  if (raining) return { raining, wet: true };
  // the block before (the previous day's last block at midnight)
  const prev = hollowTime(ms - (t.hour % BLOCK_H) * 3_600_000 - (t.minute + 1) * 60_000);
  return { raining: false, wet: blockRain(prev.dayKey, Math.floor(prev.hour / BLOCK_H)) };
}

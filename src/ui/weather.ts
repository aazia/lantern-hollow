// The weather the server last said (src/sim/weather.ts): for drawing rain and for words. The rules never read this.
import type { ServerMessage } from '../../shared/messages.ts';

let now = { raining: false, wet: false };
export const onWeather = (m: Extract<ServerMessage, { type: 'weather' }>): void => {
  now = { raining: m.raining, wet: m.wet };
};
/** Whether it is raining, and whether the ground is wet. */
export const weatherNow = (): Readonly<{ raining: boolean; wet: boolean }> => now;

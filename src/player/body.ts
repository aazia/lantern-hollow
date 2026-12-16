// Your body (survival.md §16.3). The server owns hunger and sends it with `needs`; the client never shows the number,
// only what a body would feel: the stomach's state in words, slower legs and blurred screen edges when it's low.
// Solo or offline there is no hunger, so nothing changes.
import { CONFIG } from '../config.ts';

export type Stomach = 'fed' | 'peckish' | 'hungry' | 'starving';
let hunger = 100;
let stomach: Stomach = 'fed';

export function setNeeds(h: number, s: Stomach): void {
  hunger = Math.max(0, Math.min(100, h));
  stomach = s;
}
export const stomachNow = (): Stomach => stomach;

/** How strong the low-hunger cues are: 0 above CONFIG.hunger.cuesBelow, 1 at zero. */
export function hungerCue(): number {
  const below = CONFIG.hunger.cuesBelow;
  return hunger >= below ? 0 : 1 - hunger / below;
}
/** Your walking and running speed as a share of normal. */
export function hungerSlow(): number {
  return 1 - (1 - CONFIG.hunger.slowest) * hungerCue();
}

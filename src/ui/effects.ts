// Mushroom effects on the client (content/rules/effects.json, plan B1). The server decides and sends `effect`; this
// keeps who is under what, tells you your own line, and lets the drawing code ask `effectOf(playerId)` for the
// primitives to draw (scale, tint, glow, trail, ...). It ends them itself at `endsAt` (server time).
import type { ServerMessage } from '../../shared/messages.ts';
import EFFECT_FILE from '../../content/rules/effects.json';
import { parseEffects, canUse } from '../sim/effects.ts';
import { bodyLook, moveMods } from './effectMods.ts';
import { note } from './notes.ts';

export { bodyLook, moveMods };

const FX = parseEffects(EFFECT_FILE);
/** Whether the bag offers Use for this item. */
export const usable = (item: string): boolean => canUse(FX, item);

export type Shown = { effect: string; endsAt: number; prims: Record<string, number | string | boolean> };
const on = new Map<string, Shown>();
/** Server time minus ours, so `endsAt` can be compared with the local clock. */
let skew = 0;
export const setEffectSkew = (serverNow: number, localNow: number): void => {
  skew = serverNow - localNow;
};

export function onEffect(m: Extract<ServerMessage, { type: 'effect' }>): void {
  if (m.effect === null || m.endsAt === undefined) on.delete(m.playerId);
  else on.set(m.playerId, { effect: m.effect, endsAt: m.endsAt, prims: m.prims ?? {} });
  if (m.line) note(m.line);
}

/** What to draw on this player now, or undefined. */
export function effectOf(playerId: string, localNow: number = Date.now()): Shown | undefined {
  const e = on.get(playerId);
  if (!e) return undefined;
  if (e.endsAt <= localNow + skew) {
    on.delete(playerId);
    return undefined;
  }
  return e;
}

let selfId = '';
/** Who you are, so `myEffect()` and the movement mods know which effect is yours. */
export const setEffectSelf = (id: string): void => {
  selfId = id;
};
export const myEffect = (localNow: number = Date.now()): Shown | undefined => effectOf(selfId, localNow);

export const clearEffect = (playerId: string): void => void on.delete(playerId);

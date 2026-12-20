// What v1 leaves out (Azia's scope cut, 2026-12-19). The server says which of its systems are off (`welcome.off`,
// src/sim/features.ts) and the client hides their actions and HUD. The code stays, so a system comes back by switching
// it on. Solo (no server) nothing is listed; the survival actions need a server anyway.
import type { Features } from '../sim/features.ts';

let off = new Set<string>();

export function setOff(list: readonly string[] = []): void {
  off = new Set(list);
}
export const isOff = (system: keyof Features): boolean => off.has(system);

/** No diving or reef in v1 (CLAUDE.md §0). The server has no part in it, so the flag is here; `?underwater` turns it on. */
export const underwaterOn = (): boolean => new URLSearchParams(location.search).has('underwater');

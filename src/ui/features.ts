// What v1 leaves out (Azia's scope cut, 2026-12-19). The server says which of its systems are off (`welcome.off`,
// src/sim/features.ts) and the client hides their actions and HUD. The code stays, so a system comes back by switching
// it on. Solo (no server) nothing is listed; the survival actions need a server anyway.

let off = new Set<string>();

export function setOff(list: readonly string[] = []): void {
  off = new Set(list);
}
/** `system`: a name in the server's `welcome.off` (src/sim/features.ts: hunting, cooking, hunger, spoilage, deals,
 *  introVisits, lanternWalk, gladeVendors). */
export const isOff = (system: string): boolean => off.has(system);

/** Take out of `items`, in place, those that `gone` picks, when `system` is off; the ones taken out come back (for
 *  removing from the scene). Does nothing while the system is on, and on a second call. */
export function takeOutIfOff<T>(system: string, items: T[], gone: (item: T) => boolean): T[] {
  if (!isOff(system)) return [];
  const out = items.filter(gone);
  for (const item of out) items.splice(items.indexOf(item), 1);
  return out;
}

/** No diving or reef in v1 (CLAUDE.md §0). The server has no part in it, so the flag is here; `?underwater` turns it on. */
export const underwaterOn = (): boolean => new URLSearchParams(location.search).has('underwater');

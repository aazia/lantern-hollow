// What's on an NPC's mind (living-npcs.md §14.1; Azia, 2026-12-16): something interesting or deep from their cast
// file (`onMind`, characters'), brought up in conversation when there's an opening, never twice to the same settler.
// One a day per NPC; the server remembers who has heard which. Pure.
import type { CastFile } from '../../shared/cast.ts';
import { coin } from './guidance.ts';

export type MindItem = NonNullable<CastFile['onMind']>[number];

/** A stable key for an item (its text), so reordering the file doesn't make a heard item new again. */
export function mindKey(item: MindItem): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < item.text.length; i++) h = Math.imul(h ^ item.text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

/**
 * Today's item for this settler: of the items they haven't heard, one picked by the day (the same all day, a different
 * order on other days). Null when they've heard them all or the NPC has none.
 */
export function onMindToday(
  cast: Pick<CastFile, 'id' | 'onMind'>,
  dayKey: string,
  heard: ReadonlySet<string>,
): (MindItem & { key: string }) | null {
  const fresh = (cast.onMind ?? []).map((m) => ({ ...m, key: mindKey(m) })).filter((m) => !heard.has(m.key));
  if (!fresh.length) return null;
  return fresh[Math.floor(coin(`mind:${cast.id}:${dayKey}`) * fresh.length)] ?? null;
}

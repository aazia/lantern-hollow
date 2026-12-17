// Whispers (multiplayer.md §12; Azia, 2026-12-16): `/w name words` goes to that one player, at any distance; no other
// player sees it (townsfolk close by may overhear). Names may have spaces, so the longest online name the words start
// with wins, ignoring case ("/w kip moss hi" → Kip Moss even when there's a Kip). Pure: no DOM.
export interface Person {
  id: string;
  name: string;
}
export type Whisper =
  { to: string; toName: string; text: string } | { error: 'no_name' | 'nothing_said'; typed: string };

/** Starts with /w (then a space or the end)? */
export const isWhisper = (line: string): boolean => /^\/w(\s|$)/i.test(line);

/** Read a `/w` line against who's online; null if it isn't a whisper. */
export function parseWhisper(line: string, people: readonly Person[]): Whisper | null {
  if (!isWhisper(line)) return null;
  const rest = line.replace(/^\/w\s*/i, '');
  const low = rest.toLowerCase();
  let best: Person | null = null;
  for (const p of people) {
    const n = p.name.toLowerCase();
    if (n && low.startsWith(n) && (low.length === n.length || /\s/.test(low[n.length] ?? '')))
      if (!best || n.length > best.name.length) best = p;
  }
  if (!best) return { error: 'no_name', typed: rest.split(/\s+/)[0] ?? '' };
  const text = rest.slice(best.name.length).trim();
  if (!text) return { error: 'nothing_said', typed: best.name };
  return { to: best.id, toName: best.name, text };
}

/** Names to offer while a `/w ` line has no full name yet: those starting with what's typed after /w. */
export function whisperNames(line: string, people: readonly Person[], max = 5): Person[] {
  if (!isWhisper(line)) return [];
  const typed = line.replace(/^\/w\s*/i, '').toLowerCase();
  // a full name followed by a space: you're writing the message now
  if (people.some((p) => typed.startsWith(p.name.toLowerCase() + ' '))) return [];
  return people
    .filter((p) => p.name.toLowerCase().startsWith(typed))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, max);
}

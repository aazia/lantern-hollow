// Where item names appear in a line of speech, so the client can bold them (a card on hover). Pure: the text and the
// prompts are never changed.
export interface NamedItem {
  item: string;
  name: string;
}
export interface ItemSpan {
  start: number;
  end: number;
  item: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole words only, any case, with a plural "s"; the longest name wins where two overlap. */
export function itemSpans(text: string, items: readonly NamedItem[]): ItemSpan[] {
  const found: ItemSpan[] = [];
  for (const { item, name } of [...items].sort((a, b) => b.name.length - a.name.length)) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escape(name)}s?(?![\\p{L}\\p{N}])`, 'giu');
    for (const m of text.matchAll(re)) {
      const span = { start: m.index, end: m.index + m[0].length, item };
      if (!found.some((f) => span.start < f.end && f.start < span.end)) found.push(span);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

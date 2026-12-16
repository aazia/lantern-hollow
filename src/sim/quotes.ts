// Which bank lines an NPC may use this turn (npcs.md §5.2): the few that match the conversation best, by keyword, so
// the model quotes only verified text and never invents a quotation. Pure; the banks come in already checked.
import type { BankLine } from '../../shared/quotes.ts';
import { keywords } from './memory.ts';

export const QUOTES = { perTurn: 3 } as const;

const lineWords = (l: BankLine): Set<string> =>
  keywords(`${l.kind === 'quote' ? l.text : l.idea} ${l.author} ${l.work} ${l.topics.join(' ')}`);

/** The NPC's best-matching lines for this text, best first; none if nothing matches at all. */
export function pickQuotes(
  lines: readonly BankLine[],
  npcId: string,
  about: string,
  k: number = QUOTES.perTurn,
) {
  const q = keywords(about);
  return lines
    .filter((l) => l.npc === npcId)
    .map((l) => ({ l, score: [...lineWords(l)].filter((w) => q.has(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.l.id.localeCompare(b.l.id))
    .slice(0, k)
    .map((x) => x.l);
}

/** The lines as the turn shows them (trusted text: the banks are verified, written by characters). */
export function quotesSection(lines: readonly BankLine[]): string {
  if (!lines.length) return '';
  const show = (l: BankLine) =>
    l.kind === 'quote'
      ? `- [${l.id}] "${l.text}" (${l.author}, ${l.work})`
      : `- [${l.id}] PARAPHRASE ONLY, say it's their idea in your words, never as a quotation: ${l.idea} (${l.author}, ${l.work})`;
  return `Lines you could use, only if one truly fits what's being said (at most one, rarely, and say who it's from). Quote them word for word or not at all; never quote anything else. If you use one, put its id in "quote_used":\n${lines.map(show).join('\n')}`;
}

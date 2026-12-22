// The tent frog's help (npcs.md §5.9): characters' scripted answers in content/cast/frog/help.json, found by topic or
// by a typed question matched on words (never AI: instant, free, always there, nothing to inject). Pure: no DOM.
import HELP from '../../content/cast/frog/help.json';
import PERSONALITY from '../../content/cast/frog/personality.json';
import { isOff } from './features.ts';

export interface HelpEntry {
  id: string;
  menu: string;
  feature: string;
  /** A system that must be on for this answer to be true (src/ui/features.ts): hidden while it is off (`welcome.off`). */
  requires?: string;
  questions: string[];
  keywords: string[];
  answer: string;
}
export const ENTRIES: readonly HelpEntry[] = (HELP as { entries: HelpEntry[] }).entries;
/** The entries that are true here now: those whose system is off (voice, until it is switched on) stay hidden. */
const live = (): HelpEntry[] => ENTRIES.filter((e) => !e.requires || !isOff(e.requires));
export const LINES = (PERSONALITY as { lines: Record<string, string[]> }).lines;

/** npcs.md §5.9's topic order; a menu not listed here comes after, in the order it first appears. */
const ORDER = [
  'The basics',
  'Controls',
  'Survival and food',
  'Your tent',
  'Talking to people',
  'The journal',
  'Death and ghosts',
  'Multiplayer and chat',
  'The map',
  'Settings',
];

/** The topics in order, each with its entries. */
export function topics(): { menu: string; entries: HelpEntry[] }[] {
  const by = new Map<string, HelpEntry[]>();
  for (const e of live()) by.set(e.menu, [...(by.get(e.menu) ?? []), e]);
  const rank = (m: string) => (ORDER.includes(m) ? ORDER.indexOf(m) : ORDER.length);
  return [...by.keys()]
    .sort((a, b) => rank(a) - rank(b))
    .map((menu) => ({ menu, entries: by.get(menu) ?? [] }));
}

const STOP = new Set(
  "a an and are can do does for how i i'm in is it me my of on or so the to what when where who why with you your".split(
    ' ',
  ),
);
/** The words that carry meaning; when a question is nothing but small words ("what does A do"), all of them. */
function words(s: string): string[] {
  const all = s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const kept = all.filter((w) => !STOP.has(w));
  return kept.length ? kept : all;
}
const norm = (s: string): string => ` ${words(s).join(' ')} `;

/**
 * The entry that best answers a typed question, or null. A question the frog was written to hear wins outright;
 * otherwise its question variants' words (shared, over the variant's) and its keywords (whole phrases in the question)
 * score it. Too little in common and the frog admits it doesn't know.
 */
export function findAnswer(question: string): HelpEntry | null {
  const plain = (x: string) =>
    x
      .toLowerCase()
      .replace(/[^a-z0-9' ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const asked = plain(question);
  const exact = live().find((e) => e.questions.some((v) => plain(v) === asked));
  if (exact) return exact;
  const q = norm(question);
  const qw = new Set(words(question));
  if (!qw.size) return null;
  let best: HelpEntry | null = null,
    top = 0;
  for (const e of live()) {
    let s = 0;
    for (const v of e.questions) {
      if (norm(v) === q) return e;
      const vw = words(v);
      if (vw.length) s = Math.max(s, (2 * vw.filter((w) => qw.has(w)).length) / vw.length);
    }
    for (const k of e.keywords) {
      const kn = norm(k);
      if (kn.trim() && q.includes(kn)) s += 0.6;
    }
    if (s > top) {
      top = s;
      best = e;
    }
  }
  return top >= 1 ? best : null;
}

/** "Ribbit. Don't know that one. Ask {npc}." with a townsperson's name filled in. */
export function noMatch(npc: string, pick = 0): string {
  const lines = LINES.no_match ?? ["Ribbit. Don't know that one. Ask {npc}."];
  return (lines[pick % lines.length] ?? '').replace('{npc}', npc);
}

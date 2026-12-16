// Content ratings (adults and young players, 13–17, in one hollow): every text the town stores or shares is 'all'
// or 'adult', so a young player's turns, Forum, news, gossip and overheard talk only ever get 'all'. Rated in code
// from characters' lexicon (content/rules/young-lexicon.json); it fails safe: a hit, or no rating at all, is adult.
// Later the summariser adds its own label too (the v5 batch); code always has the last word.
import { z } from 'zod';
import LEXICON_JSON from '../../content/rules/young-lexicon.json' with { type: 'json' };
import type { ContentLevel } from './content-level.ts';

export type Rating = 'all' | 'adult';

/** What a young listener hears instead of an adult-rated line: that something was said, never what. */
export const LOWERED_VOICES = '(they lower their voices)';

const phrase = z.string().regex(/^[a-z][a-z' -]*[a-z]$/);
export const LexiconFile = z.object({
  about: z.string(),
  terms: z.array(phrase).min(1),
  near: z.array(
    z.object({
      words: z.array(phrase).min(1),
      nearAny: z.array(phrase).min(1),
      nearWords: z.number().int().positive().max(12),
    }),
  ),
  allow: z.array(phrase),
  nearWords: z.number().int().positive(),
});
export type Lexicon = z.infer<typeof LexiconFile>;
export const LEXICON: Lexicon = LexiconFile.parse(LEXICON_JSON);

/** Lower-case words, with apostrophes kept inside words and everything else a space. */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'-]+/g, ' ')
    .split(' ')
    .filter(Boolean);
}

const hasPhrase = (w: readonly string[], p: string): boolean => {
  const ps = p.split(/[ ]+/);
  for (let i = 0; i + ps.length <= w.length; i++) if (ps.every((x, j) => w[i + j] === x)) return true;
  return false;
};

/** Take the allowed phrases out first ("high stones", "garden bed"), so they never count. */
function withoutAllowed(w: readonly string[], allow: readonly string[]): string[] {
  const out = [...w];
  for (const a of allow) {
    const ps = a.split(' ');
    for (let i = 0; i + ps.length <= out.length; i++)
      if (ps.every((x, j) => out[i + j] === x)) for (let j = 0; j < ps.length; j++) out[i + j] = '·';
  }
  return out;
}

/** 'adult' if the text has a lexicon term, or a context word (trip, high, smoke…) near its trigger. */
export function rate(text: string | null | undefined, lex: Lexicon = LEXICON): Rating {
  if (!text) return 'all';
  const w = withoutAllowed(words(text), lex.allow);
  if (lex.terms.some((t) => hasPhrase(w, t))) return 'adult';
  for (const r of lex.near)
    for (let i = 0; i < w.length; i++) {
      if (!r.words.includes(w[i] ?? '')) continue;
      const lo = Math.max(0, i - r.nearWords),
        hi = Math.min(w.length, i + r.nearWords + 1);
      for (let j = lo; j < hi; j++) if (j !== i && r.nearAny.includes(w[j] ?? '')) return 'adult';
    }
  return 'all';
}

/** Several texts as one: adult if any is. */
export const rateAll = (...texts: (string | null | undefined)[]): Rating =>
  texts.some((t) => rate(t) === 'adult') ? 'adult' : 'all';

/** May this player see it? A missing rating counts as adult (the safe direction). */
export const visibleTo = (level: ContentLevel, rating: string | null | undefined): boolean =>
  level === 'adult' || rating === 'all';

/** An overheard NPC–NPC line as this listener gets it: a young listener hears that something was said, never what. */
export const heardLine = (level: ContentLevel, text: string): string =>
  visibleTo(level, rate(text)) ? text : LOWERED_VOICES;

/** SQL for "only what this level may see", for a column named `col`. */
export const ratingSql = (level: ContentLevel, col = 'rating'): string =>
  level === 'adult' ? '1 = 1' : `${col} = 'all'`;

/** Records a young player's turn may carry: only those that rate 'all' (re-rated here, whatever was stored). */
export const keepAll = <T extends { text: string }>(records: readonly T[]): T[] =>
  records.filter((r) => rate(r.text) === 'all');

/**
 * A turn's context for a young player: every record and every text block that rates adult is left out, so nothing
 * from an adult's talk, gossip, news, plan or quotes can reach them through the NPC. Trusted code text too: a quote or
 * a line on its mind that rates adult goes. For an adult, unchanged.
 */
export function lifeFor<
  L extends {
    inner: { text: string }[];
    remembered?: { text: string }[];
    news?: { text: string }[];
    onMind?: { text: string; why: string };
    standing?: string;
    quotes?: string;
    guidance?: string;
    gift?: string;
    deals?: string;
  },
>(life: L, level: ContentLevel): L {
  if (level === 'adult') return life;
  const str = (s: string | undefined) => (s !== undefined && rate(s) === 'adult' ? undefined : s);
  return {
    ...life,
    inner: keepAll(life.inner),
    ...(life.remembered && { remembered: keepAll(life.remembered) }),
    ...(life.news && { news: keepAll(life.news) }),
    onMind: life.onMind && rateAll(life.onMind.text, life.onMind.why) === 'all' ? life.onMind : undefined,
    standing: str(life.standing),
    quotes: str(life.quotes),
    guidance: str(life.guidance),
    gift: str(life.gift),
    deals: str(life.deals),
  };
}

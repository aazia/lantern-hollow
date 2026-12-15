// Quote banks (content/cast/quotes/, npcs.md §5.2, that folder's README): one zod schema per line kind, plus the
// bank-wide rules a single line can't check (copyrighted-author caps, unique ids, file ↔ npc ↔ kind).
// Pure: callers read the files and pass the lines in, so the server, build checks and tests share one validator.
import { z } from 'zod';

/** At most this many quotes per copyrighted author, across every bank (Azia, 2026-12-15; npcs.md §5.2). */
export const MAX_COPYRIGHTED_PER_AUTHOR = 5;
/** Copyrighted lines must be under two sentences. */
export const MAX_COPYRIGHTED_SENTENCES = 1;

const text = z.string().trim().min(1);
const npcId = z.string().regex(/^[a-z][a-z0-9-]*$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

const common = {
  // `<npc>.<slug>`; the npc prefix must match `npc` (checked below).
  id: z.string().regex(/^[a-z][a-z0-9-]*\.[a-z0-9-]+$/, 'expected "<npc>.<slug>"'),
  npc: npcId,
  author: text,
  work: text,
  year: z.number().int().min(-1000).max(2100),
  topics: z.array(text).min(1),
};

/** Where in the work: a chapter plus a paragraph, sonnet or page in Azia's copy. */
const Locator = z
  .strictObject({
    chapter: text,
    paragraph: z.number().int().positive().optional(),
    sonnet: z.number().int().positive().optional(),
    pdf_page: z.number().int().positive().optional(),
    note: text.optional(),
  })
  .refine((l) => l.paragraph !== undefined || l.sonnet !== undefined || l.pdf_page !== undefined, {
    message: 'locator needs a paragraph, sonnet or pdf_page',
  });

/** A public text (Project Gutenberg) or Azia's own copy (copyrighted works, read-only). */
const Source = z.union([
  z.strictObject({ gutenberg: z.number().int().positive(), url: z.url() }),
  z.strictObject({ copy: text }),
]);

const Verified = z.strictObject({ method: text, date: isoDate });

export const QuoteLine = z
  .strictObject({
    ...common,
    kind: z.literal('quote'),
    text,
    translator: text.nullable(),
    locator: Locator,
    source: Source,
    pd: text.nullable(),
    rights: z.enum(['public-domain', 'copyrighted']),
    verified: Verified,
  })
  .superRefine((q, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (q.rights === 'public-domain') {
      if (q.pd === null) issue('pd', 'public-domain lines say why in "pd"');
      return;
    }
    // Copyrighted: short, from Azia's copy, page-located, no public-domain claim.
    if (q.pd !== null) issue('pd', 'copyrighted lines have "pd": null');
    if (!('copy' in q.source)) issue('source', 'copyrighted lines name Azia\'s copy in "source.copy"');
    if (q.locator.pdf_page === undefined) issue('locator', 'copyrighted lines need "locator.pdf_page"');
    const n = sentenceCount(q.text);
    if (n > MAX_COPYRIGHTED_SENTENCES)
      issue('text', `copyrighted lines must be under two sentences (has ${n})`);
  });
export type QuoteLine = z.infer<typeof QuoteLine>;

export const ParaphraseLine = z.strictObject({
  ...common,
  kind: z.literal('paraphrase'),
  status: text,
  // A plain summary in our own words: no quoted text at all, so no quotation marks.
  idea: text.refine((s) => !/["“”„«»]/.test(s), 'a paraphrase quotes nothing: no quotation marks in "idea"'),
  note: text,
});
export type ParaphraseLine = z.infer<typeof ParaphraseLine>;

export const BankLine = z.discriminatedUnion('kind', [QuoteLine, ParaphraseLine]);
export type BankLine = z.infer<typeof BankLine>;

/**
 * Sentences in a line: a run of . ! ? … (plus closing quotes or brackets) followed by the end, or by whitespace and
 * something other than a lowercase letter (so "e.g. this" and a mid-sentence "… and" don't end one).
 * Errs towards counting more (an abbreviation like "Mr." counts as a stop), which is the safe side for a cap.
 * Colons, semicolons and verse line breaks don't end a sentence.
 */
export function sentenceCount(s: string): number {
  const t = s.trim();
  if (!t) return 0;
  const stops = t.match(/[.!?…]+["'”’)\]]*(?=\s+[^\sa-z]|\s*$)/g)?.length ?? 0;
  return /[.!?…]["'”’)\]]*$/.test(t) ? stops : stops + 1;
}

/** One bank file: `<npc>.jsonl` holds quotes, `<npc>.paraphrase.jsonl` paraphrases. */
export interface BankFile {
  name: string;
  content: string;
}

/** Parse every line of every bank file. Returns the lines that passed and one message per problem. */
export function checkBanks(files: BankFile[]): { lines: BankLine[]; errors: string[] } {
  const lines: BankLine[] = [];
  const errors: string[] = [];
  const seen = new Map<string, string>();
  for (const file of files) {
    const m = /^([a-z][a-z0-9-]*)(\.paraphrase)?\.jsonl$/.exec(file.name);
    if (!m) {
      errors.push(`${file.name}: not a bank file name (<npc>.jsonl or <npc>.paraphrase.jsonl)`);
      continue;
    }
    const [, npc, para] = m;
    const kind = para ? 'paraphrase' : 'quote';
    file.content.split('\n').forEach((raw, i) => {
      if (!raw.trim()) return;
      const at = `${file.name}:${i + 1}`;
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        errors.push(`${at}: not valid JSON`);
        return;
      }
      const r = BankLine.safeParse(json);
      if (!r.success) {
        for (const iss of r.error.issues)
          errors.push(`${at}: ${iss.path.join('.') || '(line)'}: ${iss.message}`);
        return;
      }
      const line = r.data;
      if (line.kind !== kind) errors.push(`${at}: a ${line.kind} line in a ${kind} file`);
      if (line.npc !== npc) errors.push(`${at}: npc "${line.npc}" in ${npc}'s bank`);
      if (!line.id.startsWith(`${line.npc}.`))
        errors.push(`${at}: id "${line.id}" must start with "${line.npc}."`);
      const dup = seen.get(line.id);
      if (dup) errors.push(`${at}: id "${line.id}" already used at ${dup}`);
      seen.set(line.id, at);
      lines.push(line);
    });
  }
  errors.push(...copyrightedCapErrors(lines));
  return { lines, errors };
}

/** At most MAX_COPYRIGHTED_PER_AUTHOR copyrighted quotes per author, counted across all NPCs' banks. */
export function copyrightedCapErrors(lines: BankLine[]): string[] {
  const byAuthor = new Map<string, string[]>();
  for (const l of lines) {
    if (l.kind !== 'quote' || l.rights !== 'copyrighted') continue;
    const key = l.author.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');
    byAuthor.set(key, [...(byAuthor.get(key) ?? []), l.id]);
  }
  return [...byAuthor.values()]
    .filter((ids) => ids.length > MAX_COPYRIGHTED_PER_AUTHOR)
    .map(
      (ids) =>
        `copyrighted author has ${ids.length} quotes (max ${MAX_COPYRIGHTED_PER_AUTHOR}): ${ids.join(', ')}`,
    );
}

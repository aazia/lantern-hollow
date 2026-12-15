// Quote banks (content/cast/quotes/, npcs.md §5.2): every bank file validates against shared/quotes.ts, including the
// copyrighted-quote limits (rights flag, max 5 per copyrighted author, under two sentences).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { checkBanks, sentenceCount, MAX_COPYRIGHTED_PER_AUTHOR, type BankFile } from '../../shared/quotes.ts';

const DIR = 'content/cast/quotes';
const bankFiles = (): BankFile[] =>
  fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith('.jsonl'))
    .sort()
    .map((name) => ({ name, content: fs.readFileSync(path.join(DIR, name), 'utf8') }));

// The banks come from the characters branch; until it is merged there is nothing to read here.
describe.skipIf(!fs.existsSync(DIR))('the real quote banks', () => {
  it('every line of every bank file is valid, and the bank-wide caps hold', () => {
    const files = bankFiles();
    expect(files.length).toBeGreaterThan(0);
    const { lines, errors } = checkBanks(files);
    expect(errors).toEqual([]);
    expect(lines.length).toBeGreaterThan(0);
  });

  it('copyrighted quotes are flagged, short, and within the per-author cap', () => {
    const { lines } = checkBanks(bankFiles());
    const perAuthor = new Map<string, number>();
    for (const l of lines) {
      if (l.kind !== 'quote' || l.rights !== 'copyrighted') continue;
      expect(sentenceCount(l.text), l.id).toBeLessThan(2);
      perAuthor.set(l.author, (perAuthor.get(l.author) ?? 0) + 1);
    }
    for (const [author, n] of perAuthor) expect(n, author).toBeLessThanOrEqual(MAX_COPYRIGHTED_PER_AUTHOR);
  });
});

const pdQuote = {
  id: 'kip.austen-hope',
  npc: 'kip',
  kind: 'quote',
  text: 'You pierce my soul. I am half agony, half hope.',
  author: 'Jane Austen',
  work: 'Persuasion',
  translator: null,
  year: 1817,
  locator: { chapter: 'Chapter XXIII', paragraph: 42 },
  source: { gutenberg: 105, url: 'https://www.gutenberg.org/ebooks/105' },
  pd: 'US public domain: first published 1817',
  rights: 'public-domain',
  topics: ['love'],
  verified: { method: 'exact match', date: '2026-12-15' },
};
const crQuote = (n: number, extra: object = {}) => ({
  ...pdQuote,
  id: `kip.modern-${n}`,
  text: 'A single short sentence from a modern book.',
  author: 'Modern Writer',
  work: 'A Modern Book',
  year: 1990,
  locator: { chapter: 'One', pdf_page: 10 + n },
  source: { copy: '~/Desktop/books/modern.pdf' },
  pd: null,
  rights: 'copyrighted',
  ...extra,
});
const paraphrase = {
  id: 'kip.modern-idea',
  npc: 'kip',
  kind: 'paraphrase',
  author: 'Modern Writer',
  work: 'A Modern Book',
  year: 1990,
  status: 'in copyright: paraphrase only',
  idea: 'A plain summary of the idea, in our own words.',
  topics: ['ideas'],
  note: 'summary, not text from the work',
};
const jsonl = (...xs: object[]) => xs.map((x) => JSON.stringify(x)).join('\n') + '\n';
const check = (name: string, ...xs: object[]) =>
  checkBanks([{ name, content: jsonl(...xs) }]).errors.join('\n');

describe('quote bank rules', () => {
  it('accepts a public-domain quote, a copyrighted quote and a paraphrase in the right files', () => {
    const r = checkBanks([
      { name: 'kip.jsonl', content: jsonl(pdQuote, crQuote(1)) },
      { name: 'kip.paraphrase.jsonl', content: jsonl(paraphrase) },
    ]);
    expect(r.errors).toEqual([]);
    expect(r.lines).toHaveLength(3);
  });

  it('a copyrighted quote must be under two sentences', () => {
    expect(check('kip.jsonl', crQuote(1, { text: 'One sentence. Two sentences.' }))).toMatch(
      /under two sentences \(has 2\)/,
    );
  });

  it(`at most ${MAX_COPYRIGHTED_PER_AUTHOR} copyrighted quotes per author, across all banks`, () => {
    const five = [1, 2, 3, 4, 5].map((n) => crQuote(n));
    expect(check('kip.jsonl', ...five)).toBe('');
    const r = checkBanks([
      { name: 'kip.jsonl', content: jsonl(...five) },
      {
        name: 'mo.jsonl',
        content: jsonl(crQuote(6, { id: 'mo.modern-6', npc: 'mo', author: ' modern  WRITER' })),
      },
    ]);
    expect(r.errors.join('\n')).toMatch(/has 6 quotes \(max 5\)/);
  });

  it('public-domain authors are not capped', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ ...pdQuote, id: `kip.austen-${i}` }));
    expect(check('kip.jsonl', ...many)).toBe('');
  });

  it("a copyrighted quote names Azia's copy, a pdf page, and no public-domain reason", () => {
    const errs = check(
      'kip.jsonl',
      crQuote(1, {
        source: pdQuote.source,
        locator: { chapter: 'One', paragraph: 3 },
        pd: 'public domain',
      }),
    );
    expect(errs).toMatch(/source\.copy/);
    expect(errs).toMatch(/pdf_page/);
    expect(errs).toMatch(/"pd": null/);
  });

  it('a public-domain quote says why, and the rights flag is required', () => {
    expect(check('kip.jsonl', { ...pdQuote, pd: null })).toMatch(/say why in "pd"/);
    const noRights: Partial<typeof pdQuote> = { ...pdQuote };
    delete noRights.rights;
    expect(check('kip.jsonl', noRights)).toMatch(/rights/);
  });

  it('a paraphrase holds no quoted text', () => {
    expect(check('kip.paraphrase.jsonl', { ...paraphrase, idea: 'He said “time is a river”.' })).toMatch(
      /no quotation marks/,
    );
    expect(check('kip.paraphrase.jsonl', { ...paraphrase, text: 'a quote' })).toMatch(/text/);
  });

  it('lines sit in the right file for their kind and npc, with unique ids', () => {
    expect(check('kip.paraphrase.jsonl', pdQuote)).toMatch(/a quote line in a paraphrase file/);
    expect(check('kip.jsonl', paraphrase)).toMatch(/a paraphrase line in a quote file/);
    expect(check('mo.jsonl', pdQuote)).toMatch(/npc "kip" in mo's bank/);
    expect(check('kip.jsonl', { ...pdQuote, id: 'mo.austen-hope' })).toMatch(/must start with "kip."/);
    expect(check('kip.jsonl', pdQuote, pdQuote)).toMatch(/already used/);
    expect(check('notes.txt', pdQuote)).toMatch(/not a bank file name/);
  });

  it('rejects unknown fields, bad JSON, bad dates and missing locators', () => {
    expect(check('kip.jsonl', { ...pdQuote, txet: 'typo' })).toMatch(/txet/);
    expect(checkBanks([{ name: 'kip.jsonl', content: '{nope\n' }]).errors[0]).toMatch(/not valid JSON/);
    expect(check('kip.jsonl', { ...pdQuote, verified: { method: 'x', date: '15/12/2026' } })).toMatch(
      /YYYY-MM-DD/,
    );
    expect(check('kip.jsonl', { ...pdQuote, locator: { chapter: 'I' } })).toMatch(
      /paragraph, sonnet or pdf_page/,
    );
  });
});

describe('sentenceCount', () => {
  it.each([
    ['You have shown me a strange image, and they are strange prisoners.', 1],
    ['Like ourselves, I replied; and they see only their own shadows?', 1],
    ['Love, is it love or sleep or shadow or light\nThat lies between thine eyelids and thine eyes?', 1],
    ['Then I grasped the meaning: The salvation of man is through love.', 1],
    ['You pierce my soul. I am half agony, half hope.', 2],
    ['“Stop.” She left!', 2],
    ['no final stop', 1],
    ['It ends… and begins', 1],
    ['It ends… Then begins', 2],
    ['', 0],
  ])('%j → %i', (s, n) => expect(sentenceCount(s)).toBe(n));
});

// The Well-keeper's doc lookup (server/core/doc-sections.ts, task 13): every bundled doc and heading is in the index,
// ids are unique, lookups only return indexed sections and stay within the caps.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOC_LOOKUP } from '../../src/sim/config.ts';
import { docKey, lookup, parseLibrary, renderIndex, splitFiles } from '../../server/core/doc-sections.ts';
import { bundleFiles } from '../../tools/docs-bundle/gen.ts';

const root = new URL('../../', import.meta.url);
const files = bundleFiles();
const read = (f: string) => readFileSync(new URL(f, root), 'utf8');
/** The bundle as server/docs-bundle.ts builds it (wrangler imports the .md files as text; Node can't). */
const bundle = files.map((f) => `\n\n# FILE: ${f}\n\n${read(f)}`).join('');
const lib = parseLibrary(bundle);

/** `##`/`###` headings outside code fences, read independently of the parser. */
function headings(text: string): string[] {
  let fence = false;
  const out: string[] = [];
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) fence = !fence;
    const m = fence ? null : /^#{2,3} (.+)$/.exec(line);
    if (m?.[1]) out.push(m[1].trim());
  }
  return out;
}

describe('the docs index', () => {
  it('splits the bundle back into exactly the bundled files', () => {
    expect(splitFiles(bundle).map((f) => f.file)).toEqual(files);
    expect(lib.claudeMd).toBe(read('CLAUDE.md'));
  });

  it('every bundled doc, and every heading in it, has an index entry (CLAUDE.md goes in whole)', () => {
    for (const f of files.filter((x) => x !== 'CLAUDE.md')) {
      const mine = lib.sections.filter((s) => s.file === f);
      expect(mine.length, f).toBeGreaterThan(0);
      const indexed = new Set(mine.map((s) => s.heading));
      for (const h of headings(read(f))) {
        const body = read(f).split(`## ${h}`)[1] ?? '';
        const empty = !body
          .split(/\n#{2,3} /)[0]
          ?.replace(/^.*\n/, '')
          .trim();
        if (!empty) expect(indexed.has(h), `${f} › ${h}`).toBe(true);
      }
    }
  });

  it('section ids are unique, name their doc, and stay the same for the same docs', () => {
    const ids = lib.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of lib.sections) expect(s.id.startsWith(`${docKey(s.file)}#`), s.id).toBe(true);
    expect(parseLibrary(bundle).sections.map((s) => s.id)).toEqual(ids);
    expect(lib.byId.has('living-npcs#14.12a')).toBe(true);
    expect(lib.byId.has('survival#16.4')).toBe(true);
  });

  it('no section is longer than the cap; long ones split into parts at paragraph breaks', () => {
    for (const s of lib.sections) expect(s.text.length, s.id).toBeLessThanOrEqual(DOC_LOOKUP.sectionMaxChars);
    const long = `# FILE: docs/design/x.md\n\n## 1. Long\n${'A paragraph of words. '.repeat(400)}\n\n${'More words here. '.repeat(500)}`;
    const parts = parseLibrary(long).sections;
    expect(parts.map((s) => s.id)).toEqual(['x#1', 'x#1/2']);
    expect(parts[1]?.heading).toBe('1. Long (part 2)');
  });

  it('one short line per section: id, heading and the first sentence', () => {
    const lines = renderIndex(lib).split('\n');
    expect(lines.length).toBe(lib.sections.length);
    for (const s of lib.sections) expect(s.summary.length).toBeLessThanOrEqual(DOC_LOOKUP.summaryChars);
    expect(lines.find((l) => l.startsWith('living-npcs#14.12a ›'))).toContain('The Well-keeper');
  });
});

describe('lookup', () => {
  it('returns only indexed sections; unknown ids, paths and private docs are refused', () => {
    const lk = lookup(lib, ['survival#16.4', '../../.dev.vars', 'cast-profiles#1', 'voices/hank#1'], 8);
    expect(lk.read).toEqual(['survival#16.4']);
    expect(lk.unknown).toEqual(['../../.dev.vars', 'cast-profiles#1', 'voices/hank#1']);
    expect(lk.text).toContain('### [survival#16.4]');
    expect(lookup(lib, ['nope#1'], 8).text).toBe('');
  });

  it('caps sections per lookup and drops the longest first past the character cap', () => {
    const all = lib.sections.map((s) => s.id);
    const lk = lookup(lib, all, DOC_LOOKUP.maxSections);
    expect(lk.read.length).toBeLessThanOrEqual(DOC_LOOKUP.maxSections);
    const chars = lk.read.reduce((n, id) => n + (lib.byId.get(id)?.text.length ?? 0), 0);
    expect(chars).toBeLessThanOrEqual(DOC_LOOKUP.maxChars);
    expect(lk.dropped.length).toBeGreaterThan(0);
    expect(lk.text).toContain('Left out to keep this short');
    const biggest = [...lib.sections].sort((a, b) => b.text.length - a.text.length).slice(0, 6);
    const big = lookup(
      lib,
      biggest.map((s) => s.id),
      8,
    );
    expect(big.dropped).toContain(biggest[0]?.id);
  });

  it('asking twice for the same section reads it once', () => {
    expect(lookup(lib, ['survival#16.4', 'survival#16.4'], 8).read).toEqual(['survival#16.4']);
  });
});

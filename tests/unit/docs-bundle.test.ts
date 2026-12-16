// The design docs bundled into the Worker for the Well-keeper (server/docs-bundle.ts, living-npcs.md §14.12a).
// It carries CLAUDE.md and an index and looks sections up (task 13, Azia's choice), so the bundle itself has no
// size cap; the part in every prompt does. Private writing never goes into a prompt: voices/, character-sheets/ and
// cast-profiles.md, settler-creation.md and library.md (character content and personal material; PM + Azia,
// 2026-12-15). decisions.md is left out for size (PM, 2026-12-15): append-only and growing, its decisions are already
// in the design files.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { estimateTokens } from '../../src/sim/budget.ts';
import { parseLibrary, renderIndex } from '../../server/core/doc-sections.ts';
import { bundleFiles, EXCLUDED_DESIGN_DOCS, OUT, render } from '../../tools/docs-bundle/gen.ts';

// Listed here on purpose, not read from the generator: these must never reach a prompt.
const PRIVATE_DOCS = ['cast-profiles.md', 'settler-creation.md', 'library.md'];
// Left out as a dated log (its decisions are in the design files), not for privacy.
const SIZE_EXCLUDED = ['decisions.md'];

const root = new URL('../../', import.meta.url);
// The list is generated from the folders (tools/docs-bundle/gen.ts), so a new design doc needs no code edit.
const bundled = bundleFiles();

describe('the design docs bundle', () => {
  it('what goes in every Well-keeper prompt (CLAUDE.md and the index) stays under ~15k tokens', () => {
    const bundle = bundled
      .map((f) => `\n\n# FILE: ${f}\n\n${readFileSync(new URL(f, root), 'utf8')}`)
      .join('');
    const lib = parseLibrary(bundle);
    expect(estimateTokens(lib.claudeMd.length + renderIndex(lib).length)).toBeLessThan(15_000);
  });

  it('holds every docs/design/*.md and specs/, hall/ docs, minus the private ones and decisions; never voices/, character-sheets/, drafts/ or decisions/', () => {
    const md = (dir: string) =>
      readdirSync(new URL(dir, root))
        .filter((f) => f.endsWith('.md') && !PRIVATE_DOCS.includes(f) && !SIZE_EXCLUDED.includes(f))
        .map((f) => `${dir}${f}`);
    const design = [...md('docs/design/'), ...md('docs/design/specs/'), ...md('docs/design/hall/')].sort();
    expect(bundled.filter((f) => f.startsWith('docs/design/')).sort()).toEqual(design);
    expect(
      bundled.filter(
        (f) =>
          /docs\/design\/(voices|character-sheets|drafts|decisions)\//.test(f) ||
          PRIVATE_DOCS.some((p) => f.endsWith(`/${p}`)),
      ),
    ).toEqual([]);
    expect(bundled).toContain('CLAUDE.md');
  });

  it('the whole bundle stays a sensible size (it is compiled into the Worker)', () => {
    expect(
      render(bundled).length + bundled.reduce((n, f) => n + readFileSync(new URL(f, root), 'utf8').length, 0),
    ).toBeLessThan(1_500_000);
  });

  it('carries no secrets', () => {
    const all = bundled.map((f) => readFileSync(new URL(f, root), 'utf8')).join('\n');
    expect(all).not.toMatch(/sk-ant-[A-Za-z0-9]/);
    expect(all).not.toMatch(/x-api-key:\s*\S/i);
    expect(all).not.toMatch(/(CF_TOKEN|ANTHROPIC_API_KEY|GITHUB_ISSUES_TOKEN)\s*=\s*\S/);
    expect(all).not.toMatch(/gh[pousr]_[A-Za-z0-9]{20,}/);
  });

  it('excludes every private doc, even before it lands in docs/design/', () => {
    for (const p of PRIVATE_DOCS) expect(EXCLUDED_DESIGN_DOCS).toContain(p);
  });

  it('the generated server/docs-bundle.ts on disk is up to date', () => {
    expect(readFileSync(new URL(OUT, root), 'utf8')).toBe(render(bundled));
  });
});

describe('cost tracker', () => {
  it("Haiku's long-prompt tier: 5× every price when total input passes 100k tokens", async () => {
    const { costUsd } = await import('../../src/sim/budget.ts');
    const at = (cacheRead: number) =>
      costUsd('claude-haiku-5-5', {
        input_tokens: 1000,
        output_tokens: 1000,
        cache_read_input_tokens: cacheRead,
      });
    expect(at(99_000)).toBeCloseTo((1000 * 0.1 + 1000 * 0.5 + 99_000 * 0.01) / 1e6);
    expect(at(99_001)).toBeCloseTo((5 * (1000 * 0.1 + 1000 * 0.5 + 99_001 * 0.01)) / 1e6);
    // Opus has no such tier.
    expect(costUsd('claude-opus-5-5', { input_tokens: 200_000, output_tokens: 0 })).toBeCloseTo(0.8);
  });

  it('estimates ~3 characters per token', () => {
    expect(estimateTokens(3000)).toBe(1000);
  });
});

// The design docs bundled into the Worker for the Well-keeper (server/docs-bundle.ts, living-npcs.md §14.12a).
// Azia's choice: keep sending all the docs, under an ~80k-token cap; when this fails, switch to sending only
// relevant sections (plan that then). Private writing never goes into a prompt: voices/, character-sheets/ and
// cast-profiles.md (character content and personal material; PM + Azia, 2026-12-15).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { estimateTokens } from '../../src/sim/budget.ts';
import { bundleFiles, OUT, render } from '../../tools/docs-bundle/gen.ts';

const root = new URL('../../', import.meta.url);
// The list is generated from the folders (tools/docs-bundle/gen.ts), so a new design doc needs no code edit.
const bundled = bundleFiles();

describe('the design docs bundle', () => {
  it('stays under ~80k tokens (the cap Azia chose)', () => {
    const chars = bundled.reduce((n, f) => n + readFileSync(new URL(f, root), 'utf8').length, 0);
    expect(estimateTokens(chars)).toBeLessThan(80_000);
  });

  it('holds every docs/design/*.md except cast-profiles.md, and nothing from voices/ or character-sheets/', () => {
    const design = readdirSync(new URL('docs/design/', root))
      .filter((f) => f.endsWith('.md') && f !== 'cast-profiles.md')
      .map((f) => `docs/design/${f}`)
      .sort();
    expect(bundled.filter((f) => f.startsWith('docs/design/')).sort()).toEqual(design);
    expect(
      bundled.filter((f) => /docs\/design\/(voices\/|character-sheets\/|cast-profiles\.md)/.test(f)),
    ).toEqual([]);
    expect(bundled).toContain('CLAUDE.md');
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

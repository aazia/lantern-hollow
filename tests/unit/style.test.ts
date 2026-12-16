// A stylesheet with a lost brace swallows every rule after it, and Prettier doesn't notice (a merge did this once:
// settler creation lost its whole layout). Keep the braces balanced and never below zero.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('src/ui/style.css', () => {
  it('has balanced braces', () => {
    const css = readFileSync(new URL('../../src/ui/style.css', import.meta.url), 'utf8').replace(
      /\/\*[\s\S]*?\*\//g,
      '',
    );
    let depth = 0;
    for (const [i, line] of css.split('\n').entries()) {
      depth += (line.match(/{/g)?.length ?? 0) - (line.match(/}/g)?.length ?? 0);
      expect(depth, `line ${i + 1}`).toBeGreaterThanOrEqual(0);
    }
    expect(depth).toBe(0);
  });
});

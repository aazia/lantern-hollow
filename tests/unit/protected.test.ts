// The build-run guard's path matcher (PATCH-RUN.md).
import { describe, expect, it } from 'vitest';
import { BUILD_RUN_BRANCH, loadProtected, protectedHits } from '../../tools/petitions/protected.ts';

describe('build-run guard', () => {
  const list = loadProtected();

  it('flags protected files and anything under a protected folder', () => {
    expect(
      protectedHits(
        [
          'server/worker.ts',
          '.github/workflows/ci.yml',
          '.github/protected-paths.json',
          'package-lock.json',
          './src/sim/wellbeing.ts',
          'tools/petitions/protected.ts',
        ],
        list,
      ),
    ).toEqual([
      'server/worker.ts',
      '.github/workflows/ci.yml',
      '.github/protected-paths.json',
      'package-lock.json',
      'src/sim/wellbeing.ts',
      'tools/petitions/protected.ts',
    ]);
  });

  it('lets ordinary game code through, including look-alike names', () => {
    expect(
      protectedHits(
        [
          'server/core/conversation.ts',
          'src/sim/conversation.ts',
          'server/worker.test.ts',
          'docs/x.md',
          '',
          'a/package.json',
        ],
        list,
      ),
    ).toEqual([]);
  });

  it('only build-run branches are checked', () => {
    expect(BUILD_RUN_BRANCH.test('npc-bug/12')).toBe(true);
    expect(BUILD_RUN_BRANCH.test('azia-change/2')).toBe(true);
    expect(BUILD_RUN_BRANCH.test('p3-server-skeleton')).toBe(false);
  });

  it('the list covers everything PM required', () => {
    for (const p of [
      '.github/',
      'wrangler.toml',
      'server/identity.ts',
      'server/worker.ts',
      'server/github.ts',
      'server/core/town-core.ts',
      'server/core/wellkeeper.ts',
      'src/sim/records.ts',
      'src/sim/wellbeing.ts',
      'package.json',
      'package-lock.json',
    ])
      expect(list).toContain(p);
  });
});

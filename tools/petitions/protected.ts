// Build-run guard (PATCH-RUN.md): a pull request from a build-run branch (npc-bug/* or azia-change/*) fails CI if it
// touches a protected path. GitHub Free can't protect branches on a private repo, so this is the enforcement.
// Usage: git diff --name-only <base>...HEAD | tsx tools/petitions/protected.ts <head branch>
import { readFileSync } from 'node:fs';

export const BUILD_RUN_BRANCH = /^(npc-bug|azia-change)\//;

/** The protected paths a changed file hits. A trailing "/" protects a whole folder. */
export function protectedHits(changed: string[], protectedPaths: string[]): string[] {
  const norm = (p: string) => p.replace(/^\.\//, '').trim();
  return changed
    .map(norm)
    .filter(Boolean)
    .filter((f) => protectedPaths.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));
}

export function loadProtected(file = new URL('../../.github/protected-paths.json', import.meta.url)): string[] {
  return (JSON.parse(readFileSync(file, 'utf8')) as { paths: string[] }).paths;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const branch = process.argv[2] ?? '';
  if (!BUILD_RUN_BRANCH.test(branch)) {
    console.log(`${branch || '(no branch)'} is not a build-run branch: nothing to check.`);
    process.exit(0);
  }
  const changed = readFileSync(0, 'utf8').split('\n');
  const hits = protectedHits(changed, loadProtected());
  if (hits.length) {
    console.error(`Build-run branch ${branch} changes protected paths (see .github/protected-paths.json):`);
    for (const h of hits) console.error(`  ${h}`);
    console.error('Describe the change on the issue and label it needs-azia instead.');
    process.exit(1);
  }
  console.log(`${branch}: no protected paths touched.`);
}

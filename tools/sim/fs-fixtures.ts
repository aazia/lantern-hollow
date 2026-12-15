// Recorded AI responses on disk (tests/fixtures/llm/<key>.json), for record and replay runs (§13.6).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Completion, FixtureStore } from '../../server/llm/types.ts';

export function fsFixtures(dir: string): FixtureStore {
  return {
    get: async (key) => {
      try {
        return JSON.parse(await readFile(join(dir, `${key}.json`), 'utf8')) as Completion;
      } catch {
        return undefined;
      }
    },
    put: async (key, value) => {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${key}.json`), JSON.stringify(value, null, 2) + '\n');
    },
  };
}

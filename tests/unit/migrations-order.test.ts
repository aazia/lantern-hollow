// Migrations are numbered 1..N with no gaps (server/migrations/index.ts). `migrate` runs only ids above the stored
// schema version, so a migration that lands after a higher one would never run on a live town.
import { describe, expect, it } from 'vitest';
import { MIGRATIONS } from '../../server/migrations/index.ts';

describe('migrations', () => {
  it('are numbered 1..N in order, with no gaps', () => {
    expect(MIGRATIONS.map((m) => m.id)).toEqual(MIGRATIONS.map((_, i) => i + 1));
  });
});

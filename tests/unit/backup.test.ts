// Backups (backend.md §20.9, server/core/backup.ts): a whole world round-trips exactly; an older schema is migrated on
// restore; the night's schedule and what is kept.
import { describe, expect, it } from 'vitest';
import {
  type BackupStore,
  backupDue,
  dailyBackup,
  dump,
  fingerprint,
  markBackupDone,
  markBackupTried,
  restore,
  toPrune,
} from '../../server/core/backup.ts';
import { SCHEMA_VERSION } from '../../server/migrations/index.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { makeTown, reply } from './harness.ts';

/** A world with something in it: two settlers, a conversation, a chat line. */
async function lived() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening, you two.', intent: false }) });
  const kip = t.join('Kip');
  t.join('Wren', 2);
  await t.talk(kip, 'Hello Hank, how are the lamps?');
  t.core.chat(kip, { type: 'chat', v: 1, msgId: 'chat-1', seqAck: 0, text: 'evening all' });
  t.clock.advance(5_000);
  t.core.tick();
  return t;
}

describe('backups', () => {
  it('a whole world round-trips: every table, every row, the same checksums', async () => {
    const t = await lived();
    const before = fingerprint(t.sql);
    expect(before['players']?.rows).toBe(2);
    const lines = dump(t.sql, 'test', t.clock.now());
    const into = nodeSql();
    const r = restore(into, lines);
    expect(r).toMatchObject({ world: 'test', schema: { from: SCHEMA_VERSION, to: SCHEMA_VERSION } });
    expect(fingerprint(into)).toEqual(before);
  });

  it('restoring over a world replaces it entirely (nothing of the old one is left)', async () => {
    const a = await lived();
    const lines = dump(a.sql, 'a', a.clock.now());
    const b = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }) });
    b.join('Stranger');
    restore(b.sql, lines);
    const names = b.sql.all<{ name: string }>('SELECT name FROM players ORDER BY name').map((p) => p.name);
    expect(names).toEqual(['Kip', 'Wren']);
  });

  it('a backup from an older schema comes back at today’s (the migrations run)', async () => {
    const t = await lived();
    const lines = dump(t.sql, 'test', t.clock.now());
    // Pretend it was taken before the last migration: its schema says one less, and that migration's tables are gone.
    const header = JSON.parse(lines[0] ?? '{}') as {
      schema: number;
      tables: { name: string }[];
      indexes: string[];
    };
    header.schema = SCHEMA_VERSION - 1;
    const last = header.tables.filter((x) => x.name.startsWith('chess_'));
    expect(last.length).toBeGreaterThan(0); // migration 28 (chess) is the newest
    header.tables = header.tables.filter((x) => !x.name.startsWith('chess_'));
    header.indexes = header.indexes.filter((i) => !i.includes('chess_'));
    const body: string[] = [];
    let skip = false;
    for (const l of lines.slice(1)) {
      const v = JSON.parse(l) as unknown;
      if (!Array.isArray(v)) skip = (v as { table: string }).table.startsWith('chess_');
      if (!skip) body.push(l);
    }
    // The meta row inside the backup says schema SCHEMA_VERSION - 1 too.
    const older = [JSON.stringify(header), ...body].map((l) =>
      l.includes('"schema_version"') ? l.replace(`"${SCHEMA_VERSION}"`, `"${SCHEMA_VERSION - 1}"`) : l,
    );
    const into = nodeSql();
    const r = restore(into, older);
    expect(r.schema).toEqual({ from: SCHEMA_VERSION - 1, to: SCHEMA_VERSION });
    expect(into.one<{ n: number }>('SELECT COUNT(*) AS n FROM chess_games')?.n).toBe(0);
    expect(into.one<{ n: number }>('SELECT COUNT(*) AS n FROM players')?.n).toBe(2);
  });

  it('refuses anything that is not one of ours, and changes nothing', async () => {
    const t = await lived();
    const before = fingerprint(t.sql);
    expect(() => restore(t.sql, ['{"hello":1}'])).toThrow(/not a Lantern Hollow backup/);
    expect(fingerprint(t.sql)).toEqual(before);
  });

  it('once a New York night, from 3 am; a failure tries again half an hour later', () => {
    const sql = nodeSql();
    sql.script('CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    const at = (iso: string) => Date.parse(iso);
    expect(backupDue(sql, at('2026-12-17T07:00:00Z'))).toBeNull(); // 2 am in New York
    expect(backupDue(sql, at('2026-12-17T08:05:00Z'))).toBe('2026-12-17'); // 3:05 am
    markBackupTried(sql, at('2026-12-17T08:05:00Z'));
    expect(backupDue(sql, at('2026-12-17T08:20:00Z'))).toBeNull();
    expect(backupDue(sql, at('2026-12-17T08:40:00Z'))).toBe('2026-12-17');
    markBackupDone(sql, '2026-12-17');
    expect(backupDue(sql, at('2026-12-17T20:00:00Z'))).toBeNull();
    expect(backupDue(sql, at('2026-12-18T08:30:00Z'))).toBe('2026-12-18');
  });

  it('keeps 30 daily, 12 monthly and 10 of each other kind', () => {
    const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);
    const daily = Array.from({ length: 35 }, (_, i) => `backups/w/daily/${day(i)}.jsonl.gz`);
    const monthly = Array.from(
      { length: 14 },
      (_, i) =>
        `backups/w/monthly/${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}.jsonl.gz`,
    );
    const pre = Array.from(
      { length: 11 },
      (_, i) => `backups/w/predeploy/2026-01-${String(i + 1).padStart(2, '0')}T00-00-00-000Z.jsonl.gz`,
    );
    const gone = toPrune([...daily, ...monthly, ...pre]);
    expect(gone.sort()).toEqual([...daily.slice(0, 5), ...monthly.slice(0, 2), ...pre.slice(0, 1)].sort());
  });
});

describe('the nightly backup', () => {
  /** An in-memory bucket. */
  function memStore(): BackupStore & { keys(): string[] } {
    const m = new Map<string, string[]>();
    return {
      keys: () => [...m.keys()].sort(),
      put: async (k, lines) => (m.set(k, [...lines]), { bytes: lines.join('\n').length }),
      get: async (k) => m.get(k) ?? null,
      list: async (prefix) =>
        [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, bytes: 0, at: 0 })),
      delete: async (keys) => void keys.forEach((k) => m.delete(k)),
    };
  }

  it("writes the day's backup, this month's on the 1st, and prunes the oldest; what it wrote restores", async () => {
    const t = await lived();
    const store = memStore();
    for (let d = 1; d <= 33; d++) {
      const day = `2027-01-${String(d).padStart(2, '0')}`;
      if (d > 31)
        await dailyBackup(t.sql, store, 'w', t.clock.now(), `2027-02-${String(d - 31).padStart(2, '0')}`);
      else await dailyBackup(t.sql, store, 'w', t.clock.now(), day);
    }
    const keys = store.keys();
    expect(keys.filter((k) => k.includes('/daily/'))).toHaveLength(30);
    expect(keys.filter((k) => k.includes('/monthly/'))).toEqual([
      'backups/w/monthly/2027-01.jsonl.gz',
      'backups/w/monthly/2027-02.jsonl.gz',
    ]);
    expect(keys).not.toContain('backups/w/daily/2027-01-01.jsonl.gz');
    const lines = await store.get('backups/w/daily/2027-02-02.jsonl.gz');
    const into = nodeSql();
    restore(into, lines ?? []);
    expect(fingerprint(into)).toEqual(fingerprint(t.sql));
  });
});

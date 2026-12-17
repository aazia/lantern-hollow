// Backups of the Town's SQLite (backend.md §20.9). Platform-free: a backup is JSON lines (a header with every table's
// and index's CREATE statement and the schema version, then each table's columns and rows); the adapter compresses
// it and keeps it in R2 (server/backup-store.ts). Restoring rebuilds every table from the backup's own schema, then
// runs the migrations, so a backup from an older schema comes back at today's.
import { hollowTime } from '../../src/sim/clock.ts';
import { getMeta, migrate, setMeta } from '../migrations/index.ts';
import type { Sql, SqlValue } from '../sql.ts';

export const BACKUP_FORMAT = 'lantern-hollow-backup';

interface Header {
  kind: typeof BACKUP_FORMAT;
  v: 1;
  world: string;
  at: number;
  schema: number;
  tables: { name: string; sql: string }[];
  indexes: string[];
}

/** Where backups go, and how they're read back (the adapter: R2, gzip). */
export interface BackupStore {
  put(key: string, lines: readonly string[]): Promise<{ bytes: number }>;
  get(key: string): Promise<string[] | null>;
  list(prefix: string): Promise<{ key: string; bytes: number; at: number }[]>;
  delete(keys: readonly string[]): Promise<void>;
}

/** Our tables: not SQLite's own (`sqlite_…`), nor the platform's (`_cf_…`, the local simulator's `__…`). None of ours
 *  starts with an underscore. */
function userTables(sql: Sql): { name: string; sql: string }[] {
  return sql.all<{ name: string; sql: string }>(
    "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_%' ESCAPE '\\' ORDER BY name",
  );
}

const quote = (name: string): string => `"${name.replace(/"/g, '""')}"`;

/** The whole world as JSON lines. Read inside one transaction, so it is a consistent snapshot. */
export function dump(sql: Sql, world: string, at: number): string[] {
  return sql.tx(() => {
    const tables = userTables(sql);
    const indexes = sql
      .all<{ sql: string | null }>(
        "SELECT sql FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL AND tbl_name NOT LIKE '\\_%' ESCAPE '\\'",
      )
      .map((r) => r.sql as string);
    const header: Header = {
      kind: BACKUP_FORMAT,
      v: 1,
      world,
      at,
      schema: Number(getMeta(sql, 'schema_version') ?? 0),
      tables,
      indexes,
    };
    const lines = [JSON.stringify(header)];
    for (const t of tables) {
      // Column names from the rows themselves (no PRAGMA: the platform limits them); an empty table needs none.
      const rows = sql.all<Record<string, SqlValue>>(`SELECT * FROM ${quote(t.name)}`);
      const cols = Object.keys(rows[0] ?? {});
      lines.push(JSON.stringify({ table: t.name, cols }));
      for (const row of rows) lines.push(JSON.stringify(cols.map((c) => row[c] ?? null)));
    }
    return lines;
  });
}

/** Per-table row counts and a checksum of the rows (order-independent), to prove a restore matches. */
export function fingerprint(sql: Sql): Record<string, { rows: number; sum: string }> {
  const out: Record<string, { rows: number; sum: string }> = {};
  for (const t of userTables(sql)) {
    const rows = sql
      .all<Record<string, SqlValue>>(`SELECT * FROM ${quote(t.name)}`)
      .map((r) => JSON.stringify(r));
    rows.sort();
    out[t.name] = { rows: rows.length, sum: hash(rows.join('\n')) };
  }
  return out;
}

/** FNV-1a, 64 bits as hex: a cheap, stable checksum (not security). */
function hash(s: string): string {
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < s.length; i++) {
    h ^= BigInt(s.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
}

/**
 * Replace the whole world with a backup: every table dropped and rebuilt from the backup's schema and rows in one
 * transaction (all or nothing), then the migrations bring it up to today's schema.
 */
export function restore(
  sql: Sql,
  lines: readonly string[],
): { world: string; at: number; tables: number; rows: number; schema: { from: number; to: number } } {
  const header = JSON.parse(lines[0] ?? '{}') as Partial<Header>;
  if (header.kind !== BACKUP_FORMAT || header.v !== 1 || !Array.isArray(header.tables))
    throw new Error('not a Lantern Hollow backup');
  let rows = 0;
  sql.tx(() => {
    for (const t of userTables(sql)) sql.run(`DROP TABLE ${quote(t.name)}`);
    for (const t of header.tables ?? []) sql.script(t.sql);
    let table = '';
    let insert = '';
    for (const line of lines.slice(1)) {
      const v = JSON.parse(line) as SqlValue[] | { table: string; cols: string[] };
      if (!Array.isArray(v)) {
        table = v.table;
        insert = `INSERT INTO ${quote(table)} (${v.cols.map(quote).join(', ')}) VALUES (${v.cols.map(() => '?').join(', ')})`;
        continue;
      }
      if (!table) throw new Error('a row before its table');
      sql.run(insert, ...v);
      rows++;
    }
    for (const i of header.indexes ?? []) sql.script(i);
  });
  const schema = migrate(sql);
  return { world: header.world ?? '', at: header.at ?? 0, tables: header.tables.length, rows, schema };
}

// ---- when, and what to keep ---------------------------------------------------------------------------------------

/** The daily backup runs in the New York night, from this hour. */
export const BACKUP_HOUR = 3;
/** After a failure, try again this much later. */
export const BACKUP_RETRY_MS = 30 * 60_000;

export const dailyKey = (world: string, dayKey: string): string =>
  `backups/${world}/daily/${dayKey}.jsonl.gz`;
export const monthlyKey = (world: string, dayKey: string): string =>
  `backups/${world}/monthly/${dayKey.slice(0, 7)}.jsonl.gz`;
export const manualKey = (world: string, why: string, at: number): string =>
  `backups/${world}/${why}/${new Date(at).toISOString().replace(/[:.]/g, '-')}.jsonl.gz`;

/** Is today's backup due (and not tried too recently)? The day it's for, or null. */
export function backupDue(sql: Sql, now: number): string | null {
  const t = hollowTime(now);
  if (t.hour < BACKUP_HOUR) return null;
  if (getMeta(sql, 'backup_day') === t.dayKey) return null;
  if (now - Number(getMeta(sql, 'backup_tried_at') ?? 0) < BACKUP_RETRY_MS) return null;
  return t.dayKey;
}

export function markBackupTried(sql: Sql, now: number): void {
  setMeta(sql, 'backup_tried_at', String(now));
}

export function markBackupDone(sql: Sql, dayKey: string): void {
  setMeta(sql, 'backup_day', dayKey);
}

/** Keep 30 daily, 12 monthly and 10 of each other kind (before a migration, before a deploy, by hand). */
export function toPrune(keys: readonly string[]): string[] {
  const groups = new Map<string, string[]>();
  for (const k of keys) {
    const kind = k.split('/').at(-2) ?? '';
    groups.set(kind, [...(groups.get(kind) ?? []), k]);
  }
  const out: string[] = [];
  for (const [kind, ks] of groups) {
    const keep = kind === 'daily' ? 30 : kind === 'monthly' ? 12 : 10;
    out.push(...[...ks].sort().reverse().slice(keep)); // keys sort by date
  }
  return out;
}

/** The daily backup: today's, this month's on the 1st, then the old ones pruned. */
export async function dailyBackup(
  sql: Sql,
  store: BackupStore,
  world: string,
  now: number,
  dayKey: string,
): Promise<{ key: string; bytes: number; pruned: number }> {
  const lines = dump(sql, world, now);
  const key = dailyKey(world, dayKey);
  const { bytes } = await store.put(key, lines);
  if (dayKey.endsWith('-01')) await store.put(monthlyKey(world, dayKey), lines);
  const old = toPrune((await store.list(`backups/${world}/`)).map((o) => o.key));
  if (old.length) await store.delete(old);
  return { key, bytes, pruned: old.length };
}

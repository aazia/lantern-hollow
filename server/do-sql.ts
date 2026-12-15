// The Sql interface over Durable Object SQLite (Workers only).
import type { Sql, SqlValue } from './sql.ts';

/** Durable Object SQLite. Each exec is consumed immediately so no cursor lives across an await. */
export function doSql(storage: DurableObjectStorage): Sql {
  const all = <T>(q: string, ...b: SqlValue[]): T[] => storage.sql.exec(q, ...b).toArray() as T[];
  return {
    all,
    one: <T>(q: string, ...b: SqlValue[]) => all<T>(q, ...b)[0],
    run: (q, ...b) => void storage.sql.exec(q, ...b).toArray(),
    script: (q) => void storage.sql.exec(q).toArray(),
    tx: (fn) => storage.transactionSync(fn),
  };
}

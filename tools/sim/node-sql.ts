// The Sql interface over Node's built-in SQLite, for the fast-forward runner and core tests.
import { DatabaseSync } from 'node:sqlite';
import type { Sql, SqlValue } from '../../server/sql.ts';

export function nodeSql(path = ':memory:'): Sql & { close(): void } {
  const db = new DatabaseSync(path);
  let depth = 0;
  return {
    all: <T>(q: string, ...b: SqlValue[]) => db.prepare(q).all(...b) as T[],
    one: <T>(q: string, ...b: SqlValue[]) => db.prepare(q).get(...b) as T | undefined,
    run: (q, ...b) => void db.prepare(q).run(...b),
    script: (q) => db.exec(q),
    tx: <T>(fn: () => T): T => {
      // Nested calls join the outer transaction, as transactionSync does.
      if (depth > 0) return fn();
      depth++;
      db.exec('BEGIN');
      try {
        const r = fn();
        db.exec('COMMIT');
        return r;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
    close: () => db.close(),
  };
}

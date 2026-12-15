// The one storage interface (§19.2 rule 5). The Town DO wraps ctx.storage.sql; the fast-forward runner and
// unit tests wrap node:sqlite. Town logic only ever sees this.

export type SqlValue = string | number | null;

export interface Sql {
  all<T>(query: string, ...binds: SqlValue[]): T[];
  one<T>(query: string, ...binds: SqlValue[]): T | undefined;
  run(query: string, ...binds: SqlValue[]): void;
  /** Several statements, no binds (migrations). */
  script(query: string): void;
  /** Read → validate → write as one transaction (§20.2). The callback must be synchronous. */
  tx<T>(fn: () => T): T;
}

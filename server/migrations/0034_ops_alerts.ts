// Migration 34: ops alerts (engineering.md §19.10): spend lines crossed, the world stopping, injection attempts, error
// spikes, failed backups and deletions. Numbers and ids only, never player text. A repeat of the same kind while the
// last one is unseen and recent bumps `count` instead of adding a row.
export default {
  id: 34,
  name: 'ops_alerts',
  sql: `
CREATE TABLE ops_alerts (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1,
  last_at INTEGER NOT NULL, seen_at INTEGER, seen_by TEXT
);
CREATE INDEX ops_alerts_kind ON ops_alerts (kind, last_at);
`,
};

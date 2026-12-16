// Migration 18: reports to the wishing well (specs/trials.md §1–2). `together`: when two settlers last shared a place
// (only they may report each other). `chat_log`: public `say` chat, kept 7 days for report snapshots, never whispers
// [DEFAULT, Azia to confirm]. `reports`, `bans`, Azia's `notices` (warnings, delivered on next arrival) and
// `report_pauses` (bad-faith reporters, 30 days).
export default {
  id: 18,
  name: 'reports',
  sql: `
CREATE TABLE together (a TEXT NOT NULL, b TEXT NOT NULL, last_at INTEGER NOT NULL, PRIMARY KEY (a, b));
CREATE TABLE chat_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, player_id TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX chat_log_at ON chat_log (at);
CREATE TABLE reports (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, reporter TEXT NOT NULL, reported TEXT NOT NULL, reason TEXT NOT NULL,
  snapshot TEXT NOT NULL, wellbeing INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'bad_faith', 'warned', 'banned')),
  decided_at INTEGER, decided_by TEXT
);
CREATE INDEX reports_reporter ON reports (reporter, at);
CREATE TABLE bans (player_id TEXT PRIMARY KEY, at INTEGER NOT NULL, by TEXT NOT NULL);
CREATE TABLE notices (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, from_name TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL,
  delivered_at INTEGER
);
CREATE TABLE report_pauses (player_id TEXT PRIMARY KEY, until INTEGER NOT NULL);
`,
};

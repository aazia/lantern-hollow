// Migration 1: the Phase 0 tables. Never edit after release; add a new migration instead (§19.3).
export default {
  id: 1,
  name: 'init',
  sql: `
CREATE TABLE players (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  x REAL NOT NULL DEFAULT 0, y REAL NOT NULL DEFAULT 0, z REAL NOT NULL DEFAULT 0, rot_y REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL, schema_version INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE npc_state (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  busy_with TEXT, busy_until INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 0,
  schema_version INTEGER NOT NULL DEFAULT 1
);
-- Conversation lines with provenance (§15 layer 1). Wellbeing-path text is never stored (§16.10).
CREATE TABLE lines (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, player_id TEXT NOT NULL,
  source TEXT NOT NULL, speaker_id TEXT NOT NULL, speaker_name TEXT NOT NULL, kind TEXT NOT NULL,
  taint INTEGER NOT NULL, flagged INTEGER NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX lines_by_pair ON lines (npc_id, player_id, at);
-- Reliable server messages kept briefly for reconnect-and-resume (§20.4). player_id NULL = broadcast.
CREATE TABLE outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, player_id TEXT, body TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE idempotency (
  player_id TEXT NOT NULL, msg_id TEXT NOT NULL, status TEXT NOT NULL, result TEXT, at INTEGER NOT NULL,
  PRIMARY KEY (player_id, msg_id)
);
CREATE TABLE jobs (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, dedupe_key TEXT UNIQUE, payload TEXT NOT NULL,
  priority INTEGER NOT NULL, due_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending', lease_until INTEGER NOT NULL DEFAULT 0,
  cost_estimate REAL NOT NULL DEFAULT 0, last_error TEXT, created_at INTEGER NOT NULL, done_at INTEGER
);
CREATE INDEX jobs_due ON jobs (status, priority DESC, due_at);
-- AI cost ledger (§19.4, §20.7).
CREATE TABLE ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, day_key TEXT NOT NULL, month_key TEXT NOT NULL,
  job TEXT NOT NULL, model TEXT NOT NULL, mode TEXT NOT NULL, npc_id TEXT, player_id TEXT,
  input_tokens INTEGER NOT NULL, output_tokens INTEGER NOT NULL, cache_read INTEGER NOT NULL, cache_write INTEGER NOT NULL,
  cost_usd REAL NOT NULL, ok INTEGER NOT NULL
);
CREATE INDEX ledger_month ON ledger (month_key);
CREATE INDEX ledger_day ON ledger (day_key);
CREATE INDEX ledger_player ON ledger (player_id, at);
CREATE INDEX ledger_npc ON ledger (npc_id, day_key);
CREATE TABLE notes (id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, day_key TEXT NOT NULL, text TEXT NOT NULL, fallback INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT);
CREATE TABLE llm_fixtures (key TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`,
};

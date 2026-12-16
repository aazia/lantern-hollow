// Migration 21: the ghost state (survival.md §16.6). One row per death: where and why, the re-embodiment window's
// clock, embodiment practice, and how it ended (returned; final death waits for PR C). Kept as the record of deaths
// for Azia's admin view.
export default {
  id: 21,
  name: 'ghost',
  sql: `
CREATE TABLE ghosts (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, died_at INTEGER NOT NULL, cause TEXT NOT NULL, x REAL NOT NULL,
  z REAL NOT NULL, spent_ms INTEGER NOT NULL DEFAULT 0, online_since INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt INTEGER NOT NULL DEFAULT 0, ended_at INTEGER,
  ended TEXT CHECK (ended IN ('returned', 'final'))
);
CREATE INDEX ghosts_player ON ghosts (player_id, ended_at);
`,
};

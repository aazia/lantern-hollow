// Migration 43: proximity voice (plan A). `voice_blocks`: someone a settler never wants to hear or be heard by (both
// directions). `voice_bans`: Azia's voice ban (until NULL = for good); text chat is unaffected. `voice_log`: the report
// timeline, never audio: who joined voice, started and stopped talking, and who was in earshot when they started
// (`detail`: ids). Kept 14 days. Owner data: blocks and the log rows about you are in the export and removed with the account.
export default {
  id: 43,
  name: 'voice',
  sql: `
CREATE TABLE voice_blocks (
  player_id TEXT NOT NULL, blocked_id TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (player_id, blocked_id)
);
CREATE TABLE voice_bans (
  player_id TEXT PRIMARY KEY, at INTEGER NOT NULL, until INTEGER, by TEXT NOT NULL
);
CREATE TABLE voice_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, player_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('join', 'leave', 'talk', 'stop', 'block', 'ban')), detail TEXT
);
CREATE INDEX voice_log_at ON voice_log (at);
CREATE INDEX voice_log_player ON voice_log (player_id, at);
`,
};

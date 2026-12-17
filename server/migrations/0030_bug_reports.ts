// Migration 30: bug reports from players (⚙ → Report a bug), each tied to its 'bug' petition, with what the game knew
// and its GitHub issue; and which first-login notices an account has seen.
export default {
  id: 30,
  name: 'bug_reports',
  sql: `
CREATE TABLE bug_reports (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, petition_id TEXT NOT NULL, text TEXT NOT NULL, context TEXT NOT NULL,
  at INTEGER NOT NULL, issue_status TEXT NOT NULL DEFAULT 'queued', issue_url TEXT, tried_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX bug_reports_player ON bug_reports (player_id, at);
CREATE INDEX bug_reports_at ON bug_reports (at);
CREATE INDEX bug_reports_issue ON bug_reports (issue_status, tried_at);
ALTER TABLE players ADD COLUMN notices_seen INTEGER;
`,
};

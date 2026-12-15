// Migration 5: the Well-keeper, Azia's admin character (living-npcs.md §14.12a): its chat, proposed actions, and
// the changes she agreed to file.
export default {
  id: 5,
  name: 'wellkeeper',
  sql: `
CREATE TABLE admin_chat (id TEXT PRIMARY KEY, role TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX admin_chat_at ON admin_chat (at);
CREATE TABLE admin_actions (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'proposed',
  result TEXT, created_at INTEGER NOT NULL, done_at INTEGER
);
CREATE TABLE change_requests (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, petition_ids TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'queued', issue_url TEXT, created_at INTEGER NOT NULL, filed_at INTEGER
);
`,
};

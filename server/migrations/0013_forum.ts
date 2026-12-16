// Migration 13: The Forum (7b-3; living-npcs.md §14.7, docs/design/specs/forum.md). forum_items: the printed items,
// with their names and sources (privacy and provenance). forum_seen: when each player last got the Forum, for
// "Since you were last here".
export default {
  id: 13,
  name: 'forum',
  sql: `
CREATE TABLE forum_items (
  id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, headline TEXT NOT NULL, body TEXT NOT NULL, ps TEXT,
  byline TEXT NOT NULL, names TEXT NOT NULL, sources TEXT NOT NULL, ord INTEGER NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX forum_items_at ON forum_items (at);
CREATE TABLE forum_seen (player_id TEXT PRIMARY KEY, at INTEGER NOT NULL);
`,
};

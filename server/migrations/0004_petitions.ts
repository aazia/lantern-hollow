// Migration 4: the wishing well, simple early version (living-npcs.md §14.12).
export default {
  id: 4,
  name: 'petitions',
  sql: `
CREATE TABLE petitions (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, type TEXT NOT NULL, key TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'new',
  issue_url TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX petitions_status ON petitions (status, created_at);
`,
};

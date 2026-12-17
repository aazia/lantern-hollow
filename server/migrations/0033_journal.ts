// Migration 33: the journal and the writing buddy (arcs.md §6.1). One journal per player, from the NPC who becomes their
// writing buddy; entries (drafts, and pieces shared with the buddy with the buddy's response); the buddy's daily
// prompts. Private: drafts are never read by AI or code (Azia, 2026-12-16).
export default {
  id: 33,
  name: 'journal',
  sql: `
CREATE TABLE journals (player_id TEXT PRIMARY KEY, buddy_npc TEXT NOT NULL, given_at INTEGER NOT NULL);
CREATE TABLE journal_entries (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, prompt_id TEXT,
  shared_at INTEGER, response TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX journal_entries_player ON journal_entries (player_id, updated_at);
CREATE TABLE journal_prompts (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, npc_id TEXT NOT NULL, day_key TEXT NOT NULL, bank_index INTEGER,
  text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'answered', 'lapsed')),
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX journal_prompts_day ON journal_prompts (player_id, day_key);
`,
};

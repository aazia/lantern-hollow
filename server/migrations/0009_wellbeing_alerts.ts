// Migration 9: wellbeing alerts (survival.md §16.10). When a player says they are going to kill themselves, Azia is
// told in the admin view. This table is the only place that message is kept: admin-only, never in any prompt,
// and its text is cleared SIM_CONFIG.wellbeing.alertKeepDays after she marks it seen.
export default {
  id: 9,
  name: 'wellbeing_alerts',
  sql: `
CREATE TABLE wellbeing_alerts (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, player_id TEXT NOT NULL, player_name TEXT NOT NULL,
  npc_id TEXT NOT NULL, text TEXT NOT NULL, context TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL CHECK (source IN ('model', 'keyword')), seen_at INTEGER, seen_by TEXT
);
CREATE INDEX wellbeing_alerts_unseen ON wellbeing_alerts (seen_at, at);
`,
};

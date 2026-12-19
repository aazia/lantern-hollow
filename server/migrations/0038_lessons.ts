// Migration 38: the first session's lessons (src/sim/first-session.ts), one row per settler, so they resume after a
// disconnect or a restart.
export default {
  id: 38,
  name: 'lessons',
  sql: `
CREATE TABLE lessons (player_id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at INTEGER NOT NULL);
`,
};

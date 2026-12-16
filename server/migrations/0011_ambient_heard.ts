// Migration 11: which ambient exchanges each player has overheard, so none repeats to them within a week
// (content/cast/ambient/README.md). Kept for the no-repeat window only.
export default {
  id: 11,
  name: 'ambient_heard',
  sql: `
CREATE TABLE ambient_heard (
  player_id TEXT NOT NULL, exchange_id TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (player_id, exchange_id)
);
`,
};

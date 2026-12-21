// Migration 42: Simone's tips (content/cast/tips/v1.json, plan B6): which mushroom she pointed a settler at, where, when
// she said it, and whether they have since picked that species (so she can be glad, later). Owner data: in the export,
// removed with the account.
export default {
  id: 42,
  name: 'tips',
  sql: `
CREATE TABLE tips (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, npc_id TEXT NOT NULL, species TEXT NOT NULL, spot_id TEXT NOT NULL,
  place TEXT NOT NULL, given_at INTEGER NOT NULL, followed_at INTEGER
);
CREATE INDEX tips_player ON tips (player_id, given_at);
`,
};

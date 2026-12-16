// Migration 19: waking from near death (survival.md §16.2). One visit per player at a time: who sits with them,
// where (bed and seat), the scene's progress, when they were fed, and when the weakness after began.
export default {
  id: 19,
  name: 'bedside',
  sql: `
CREATE TABLE bedside (
  player_id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, bed_x REAL NOT NULL, bed_z REAL NOT NULL, seat_x REAL NOT NULL,
  seat_z REAL NOT NULL, started_at INTEGER NOT NULL, turns REAL NOT NULL DEFAULT 0, need REAL NOT NULL,
  said INTEGER NOT NULL DEFAULT 0, fed_at INTEGER, ended_at INTEGER, weak_since INTEGER
);
CREATE INDEX bedside_npc ON bedside (npc_id, ended_at);
`,
};

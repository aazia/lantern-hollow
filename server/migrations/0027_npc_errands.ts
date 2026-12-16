// Migration 27: NPC errands (chess: an NPC walks to a board, sits and plays, walks home; src/sim/errand.ts). One per
// NPC at most. Kept in SQL so a restart mid-walk carries on (backend1's chess row re-asks with the same seat).
export default {
  id: 27,
  name: 'npc_errands',
  sql: `
CREATE TABLE npc_errands (
  npc_id TEXT PRIMARY KEY,
  leg TEXT NOT NULL CHECK (leg IN ('out', 'home')),
  path TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  arrive_at INTEGER NOT NULL,
  speed_mps REAL NOT NULL,
  seat_x REAL NOT NULL,
  seat_z REAL NOT NULL,
  face_x REAL NOT NULL,
  face_z REAL NOT NULL,
  paused_route INTEGER NOT NULL
);
`,
};

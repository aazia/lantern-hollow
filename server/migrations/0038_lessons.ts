// Migration 38: the first session's tutorial (src/sim/first-session.ts), one row per settler, so it resumes after a
// disconnect or a restart; and what NPCs have asked settlers for (server/core/item-requests.ts); and errands may now be a meeting of two NPCs, or a walk with a settler (rebuilt: the kind's CHECK can't be altered).
export default {
  id: 38,
  name: 'lessons',
  sql: `
CREATE TABLE lessons (player_id TEXT PRIMARY KEY, state TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE item_requests (npc_id TEXT NOT NULL, player_id TEXT NOT NULL, item TEXT NOT NULL, qty INTEGER NOT NULL,
  state TEXT NOT NULL, asked_at INTEGER NOT NULL, PRIMARY KEY (npc_id, player_id, item));
CREATE TABLE npc_errands_new (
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
  paused_route INTEGER NOT NULL,
  kind TEXT NOT NULL DEFAULT 'seat' CHECK (kind IN ('seat', 'visit', 'meet', 'follow', 'lead')),
  player_id TEXT,
  since INTEGER,
  with_npc TEXT,
  talked_at INTEGER,
  place TEXT
);
INSERT INTO npc_errands_new SELECT *, NULL, NULL, NULL FROM npc_errands;
DROP TABLE npc_errands;
ALTER TABLE npc_errands_new RENAME TO npc_errands;
`,
};

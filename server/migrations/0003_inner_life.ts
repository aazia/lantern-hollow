// Migration 3: an NPC's inner life (living-npcs.md §14.1–14.2): goals, memories, the day's plan.
export default {
  id: 3,
  name: 'inner_life',
  sql: `
CREATE TABLE npc_goals (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, text TEXT NOT NULL, why TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active', taint INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, done_at INTEGER
);
CREATE INDEX npc_goals_npc ON npc_goals (npc_id, status);
CREATE TABLE npc_memories (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL,
  importance INTEGER NOT NULL, about_player TEXT, taint INTEGER NOT NULL DEFAULT 1, at INTEGER NOT NULL
);
CREATE INDEX npc_memories_npc ON npc_memories (npc_id, at);
CREATE TABLE npc_plan (
  npc_id TEXT NOT NULL, day_key TEXT NOT NULL, blocks TEXT NOT NULL, fallback INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL, PRIMARY KEY (npc_id, day_key)
);
ALTER TABLE npc_state ADD COLUMN plan_still INTEGER NOT NULL DEFAULT 0;
`,
};

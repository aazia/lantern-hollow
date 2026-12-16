// Migration 22: silence nudges and what's on an NPC's mind (Azia, 2026-12-16). Per conversation: how many nudges and
// when the last was, reset when a new talk starts. Per NPC and
// settler: which onMind items they've heard (src/sim/mind.ts mindKey), so none is told twice.
export default {
  id: 22,
  name: 'nudges_mind',
  sql: `
ALTER TABLE npc_state ADD COLUMN nudges INTEGER NOT NULL DEFAULT 0;
ALTER TABLE npc_state ADD COLUMN last_nudge INTEGER NOT NULL DEFAULT 0;
CREATE TABLE npc_mind_heard (
  npc_id TEXT NOT NULL, player_id TEXT NOT NULL, item_key TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (npc_id, player_id, item_key)
);
`,
};

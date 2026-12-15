// Migration 2: NPCs stay put while talking and end conversations on their own (npcs.md §5.5c).
export default {
  id: 2,
  name: 'conversation',
  sql: `
ALTER TABLE npc_state ADD COLUMN route_offset_ms INTEGER NOT NULL DEFAULT 0;
ALTER TABLE npc_state ADD COLUMN paused_at INTEGER;
ALTER TABLE npc_state ADD COLUMN last_activity INTEGER NOT NULL DEFAULT 0;
ALTER TABLE npc_state ADD COLUMN exchanges INTEGER NOT NULL DEFAULT 0;
`,
};

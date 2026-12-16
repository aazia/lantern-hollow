// Migration 23: broken deals, told and heard (Azia, 2026-12-16; agreements.md §21.3). deal_notes: one per broken deal,
// until the wronged NPC has raised it once (said_at). deal_heard: which other NPCs have heard of a settler's broken
// deal, and from whom; facts made by code, never model text, and never in gossip or The Forum.
export default {
  id: 23,
  name: 'deal_gossip',
  sql: `
CREATE TABLE deal_notes (
  deal_id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, player_id TEXT NOT NULL, at INTEGER NOT NULL, said_at INTEGER
);
CREATE INDEX deal_notes_pending ON deal_notes (npc_id, player_id, said_at);
CREATE TABLE deal_heard (
  npc_id TEXT NOT NULL, player_id TEXT NOT NULL, deal_id TEXT NOT NULL, from_npc TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (npc_id, deal_id)
);
CREATE INDEX deal_heard_player ON deal_heard (npc_id, player_id);
`,
};

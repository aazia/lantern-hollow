// Migration 20: simple deals with NPCs (agreements.md §21.3, §21.7). deals: every agreed deal (trades are done at
// once; lends and promises stay open until settled or broken). npc_stock: what each NPC has to trade, restocked as
// it's read. deal_trust: trust per NPC and player, from kept and broken deals only; never sent to players (#161).
export default {
  id: 20,
  name: 'deals',
  sql: `
CREATE TABLE deals (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, player_id TEXT NOT NULL, kind TEXT NOT NULL, status TEXT NOT NULL,
  body TEXT NOT NULL, due_at INTEGER, created_at INTEGER NOT NULL, settled_at INTEGER
);
CREATE INDEX deals_player ON deals (player_id, status);
CREATE INDEX deals_due ON deals (status, due_at);
CREATE TABLE npc_stock (npc_id TEXT PRIMARY KEY, stock TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE deal_trust (
  npc_id TEXT NOT NULL, player_id TEXT NOT NULL, trust REAL NOT NULL, updated_at INTEGER NOT NULL,
  PRIMARY KEY (npc_id, player_id)
);
`,
};

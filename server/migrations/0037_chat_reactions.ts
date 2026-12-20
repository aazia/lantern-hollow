// Migration 37: NPCs reacting to settlers' public chat (multiplayer.md §12). One row per decision the town asked an
// NPC for: the limits read them (per area, per NPC, per hour), and an approach keeps its line here while the NPC walks
// over. `player_id` is the settler whose line set it off. Nothing here is shown to players.
export default {
  id: 37,
  name: 'chat_reactions',
  sql: `
CREATE TABLE chat_reactions (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, player_id TEXT NOT NULL, at INTEGER NOT NULL, x REAL NOT NULL,
  z REAL NOT NULL, action TEXT NOT NULL DEFAULT 'deciding'
    CHECK (action IN ('deciding', 'ignore', 'approach', 'eavesdrop')),
  line TEXT, juiciness INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'deciding' CHECK (status IN ('deciding', 'walking', 'done'))
);
CREATE INDEX chat_reactions_at ON chat_reactions (at);
CREATE INDEX chat_reactions_player ON chat_reactions (player_id);
`,
};

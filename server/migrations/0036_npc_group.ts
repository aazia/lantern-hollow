// Migration 36: group conversations (multiplayer.md §12). Everyone in an NPC's group talk, host included, while two
// or more settlers talk with it together; the host also holds npc_state.busy_with. `private_since`: a member whose
// turn took the care path (survival.md §16.10) from then on talks with the NPC alone, unseen by the others.
export default {
  id: 36,
  name: 'npc_group',
  sql: `
CREATE TABLE npc_group (
  npc_id TEXT NOT NULL, player_id TEXT NOT NULL, name TEXT NOT NULL, joined_at INTEGER NOT NULL,
  private_since INTEGER, PRIMARY KEY (npc_id, player_id)
);
CREATE INDEX npc_group_player ON npc_group (player_id);
`,
};

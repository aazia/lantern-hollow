// Migration 27: content ratings (adults and young players in one hollow). Every stored text a young player could
// meet gets 'all' or 'adult' (src/sim/rating.ts); a missing rating counts as adult. Rows from before are rated by the
// server when it starts (TownCore.rateBackfill), in code, from the same lexicon.
export default {
  id: 27,
  name: 'ratings',
  sql: `
ALTER TABLE episodes ADD COLUMN rating TEXT;
ALTER TABLE npc_memories ADD COLUMN rating TEXT;
ALTER TABLE npc_player_notes ADD COLUMN rating TEXT;
ALTER TABLE npc_player_facts ADD COLUMN rating TEXT;
ALTER TABLE gossip ADD COLUMN rating TEXT;
ALTER TABLE forum_items ADD COLUMN rating TEXT;
ALTER TABLE npc_talks ADD COLUMN rating TEXT;
ALTER TABLE lines ADD COLUMN rating TEXT;
ALTER TABLE npc_goals ADD COLUMN rating TEXT;
ALTER TABLE npc_plan ADD COLUMN rating TEXT;
`,
};

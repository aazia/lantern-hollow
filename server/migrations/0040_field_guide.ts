// Migration 40: the field guide (content/rules/field-guide.json, plan B2). `field_guide`: the species a player has found
// (found_at) or only heard of (found_at NULL). `field_guide_facts`: what they know about one: a fact id (effect:..,
// place:.., time:..), how they learned it (experiment, observation, told), when, who told them, and whether they have
// confirmed it themselves (told ones start unconfirmed). Owner data: in the export, gone with the account.
export default {
  id: 40,
  name: 'field_guide',
  sql: `
CREATE TABLE field_guide (
  player_id TEXT NOT NULL, species TEXT NOT NULL, found_at INTEGER,
  PRIMARY KEY (player_id, species)
);
CREATE TABLE field_guide_facts (
  player_id TEXT NOT NULL, species TEXT NOT NULL, fact TEXT NOT NULL,
  how TEXT NOT NULL CHECK (how IN ('experiment', 'observation', 'told')),
  learned_at INTEGER NOT NULL, told_by TEXT, confirmed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, species, fact)
);
CREATE INDEX field_guide_facts_told ON field_guide_facts (told_by, learned_at);
`,
};

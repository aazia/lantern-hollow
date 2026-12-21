// Migration 41: NPCs who saw a mushroom do something to a player (plan B5). `effect_events`: each use that others
// could see (who, what, which mushroom, when, where). `follow_ups`: one NPC's prewritten line for that player the next
// time they meet, with the kind of sight, when it lapses and whether it was said. Owner data: in the export, removed
// with the account (the NPC's memory of it is an episode, as for any conversation).
export default {
  id: 41,
  name: 'witness',
  sql: `
CREATE TABLE effect_events (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, effect TEXT NOT NULL, species TEXT NOT NULL, at INTEGER NOT NULL,
  place TEXT, x REAL NOT NULL, z REAL NOT NULL
);
CREATE INDEX effect_events_player ON effect_events (player_id, at);
CREATE TABLE follow_ups (
  id TEXT PRIMARY KEY, event_id TEXT NOT NULL, npc_id TEXT NOT NULL, player_id TEXT NOT NULL, sight TEXT NOT NULL,
  created INTEGER NOT NULL, expires INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX follow_ups_pair ON follow_ups (npc_id, player_id, done, expires);
CREATE INDEX follow_ups_player ON follow_ups (player_id);
`,
};

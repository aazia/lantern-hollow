// Migration 8: memory that lasts (living-npcs.md §14.2; built for P10's NPC–NPC talk, relationships and Chronicle).
// Episodes are conversations; notes and facts are what an NPC knows about a player; bonds are relationships,
// moved only by bond events with a reason. Care turns (§16.10) never reach any of these.
export default {
  id: 8,
  name: 'memory',
  sql: `
CREATE TABLE episodes (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL,
  day_key TEXT NOT NULL, place TEXT, summary TEXT NOT NULL, topics TEXT NOT NULL DEFAULT '[]',
  notable INTEGER NOT NULL DEFAULT 0, taint INTEGER NOT NULL DEFAULT 1, fallback INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX episodes_at ON episodes (ended_at);
CREATE INDEX episodes_notable ON episodes (notable, ended_at);
CREATE TABLE episode_people (
  episode_id TEXT NOT NULL, kind TEXT NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL,
  PRIMARY KEY (episode_id, kind, who)
);
CREATE INDEX episode_people_who ON episode_people (kind, who);
CREATE TABLE npc_player_notes (
  npc_id TEXT NOT NULL, player_id TEXT NOT NULL, notes TEXT NOT NULL, updated_at INTEGER NOT NULL,
  taint INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (npc_id, player_id)
);
CREATE TABLE npc_player_facts (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, player_id TEXT NOT NULL, text TEXT NOT NULL,
  importance INTEGER NOT NULL, said_at INTEGER NOT NULL, episode_id TEXT, taint INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX npc_player_facts_pair ON npc_player_facts (npc_id, player_id);
CREATE TABLE bonds (
  npc_id TEXT NOT NULL, other_kind TEXT NOT NULL, other_id TEXT NOT NULL, value REAL NOT NULL,
  updated_at INTEGER NOT NULL, PRIMARY KEY (npc_id, other_kind, other_id)
);
CREATE TABLE bond_events (
  id TEXT PRIMARY KEY, npc_id TEXT NOT NULL, other_kind TEXT NOT NULL, other_id TEXT NOT NULL,
  delta REAL NOT NULL, value REAL NOT NULL, reason TEXT NOT NULL, episode_id TEXT, at INTEGER NOT NULL
);
CREATE INDEX bond_events_pair ON bond_events (npc_id, other_kind, other_id, at);
ALTER TABLE npc_memories ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE npc_memories ADD COLUMN episode_id TEXT;
`,
};

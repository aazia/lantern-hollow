// Migration 12: NPC–NPC talks and the gossip they seed (7b-2; npcs.md §5.4, living-npcs.md §14.6).
// npc_talks: one row per talk that happened (AI or ambient), with what The Forum needs to decide whether it may be
//   printed: a confidence, or overheard by players. The talk's content lives in its episode (episodes, kind npc_talk).
// gossip: what a gossip-disposition NPC might pass on, in their own words (a paraphrase, never verbatim; §15 layer 3),
//   with provenance and taint.
export default {
  id: 12,
  name: 'npc_talks',
  sql: `
CREATE TABLE npc_talks (
  id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, reason TEXT NOT NULL, at INTEGER NOT NULL,
  episode_id TEXT, ambient INTEGER NOT NULL, confidence INTEGER NOT NULL, heard_by INTEGER NOT NULL DEFAULT 0,
  notable INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX npc_talks_at ON npc_talks (at);
CREATE TABLE gossip (
  id TEXT PRIMARY KEY, by_npc TEXT NOT NULL, about TEXT NOT NULL, text TEXT NOT NULL, talk_id TEXT,
  taint INTEGER NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX gossip_at ON gossip (at);
`,
};

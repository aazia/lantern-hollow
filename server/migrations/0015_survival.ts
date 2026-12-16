// Migration 15: survival state on the server (survival.md §16.2–16.5). The rules are pure (src/sim/survival.ts,
// backend2's); the Town DO only stores what they return. `state` is PlayerSurvival / WorldSurvival as JSON, with its
// shape version, so a later shape change can migrate rows. `updated_at` is when the state was last brought up to
// date: coming back, the time since then is the time away.
// gifts: what an NPC has given a player once ever (Hank's knife), so a gift is never given twice.
export default {
  id: 15,
  name: 'survival',
  sql: `
CREATE TABLE survival_players (
  player_id TEXT PRIMARY KEY, state TEXT NOT NULL, version INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE survival_world (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL, version INTEGER NOT NULL);
CREATE TABLE gifts (
  npc_id TEXT NOT NULL, player_id TEXT NOT NULL, item TEXT NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (npc_id, player_id, item)
);
`,
};

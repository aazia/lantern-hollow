// Migration 39: mushroom effects (content/rules/effects.json, plan B1). One row per player: the effect they are under,
// the mushroom that gave it, when it started and ends (server ms) and the place they were. A new use replaces it; an
// ended one is just ignored (and cleared the next time). Owner data: in the account export and deleted with the account.
export default {
  id: 39,
  name: 'player_effects',
  sql: `
CREATE TABLE player_effects (
  player_id TEXT PRIMARY KEY, effect TEXT NOT NULL, species TEXT NOT NULL, started INTEGER NOT NULL,
  ends INTEGER NOT NULL, place TEXT
);
CREATE INDEX player_effects_ends ON player_effects (ends);
`,
};

// Migration 10: the director's log (living-npcs.md §14.6, src/sim/director.ts). What it picked and what happened:
// NPC–NPC talks, shared moments, Forum issues and, later, duels and the rest. Kept 30 days.
export default {
  id: 10,
  name: 'director',
  sql: `
CREATE TABLE director_log (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, actors TEXT NOT NULL, at INTEGER NOT NULL,
  near_players INTEGER NOT NULL DEFAULT 0, keys TEXT
);
CREATE INDEX director_log_at ON director_log (at);
`,
};

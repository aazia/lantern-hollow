// Migration 24: final death (survival.md §16.6). A settler who dies for good stays as a row (`died_at`), so every NPC's
// memories, bonds and notes about them stay theirs: the town remembers. When the player begins again their account
// moves off the row (`archived_email`) to a new row for the new person (`settler`: their creation, shared/settler.ts).
// Memorial trees where they fell.
export default {
  id: 24,
  name: 'final_death',
  sql: `
ALTER TABLE players ADD COLUMN died_at INTEGER;
ALTER TABLE players ADD COLUMN archived_email TEXT;
ALTER TABLE players ADD COLUMN settler TEXT;
CREATE TABLE memorials (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL, name TEXT NOT NULL, x REAL NOT NULL, z REAL NOT NULL,
  died_at INTEGER NOT NULL
);
`,
};

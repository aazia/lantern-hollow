// Migration 16: camps (survival.md §16.2). One per player: claimed where they pitched, standing from the next dawn
// (`stands_at`). Moving camp replaces the claim; the old tent comes down at that dawn. `players.asleep_at`: they
// slept in their tent (or closed the browser and were put to bed there) and haven't come back since.
export default {
  id: 16,
  name: 'camps',
  sql: `
CREATE TABLE camps (
  player_id TEXT PRIMARY KEY, x REAL NOT NULL, z REAL NOT NULL, shape TEXT NOT NULL, colour TEXT NOT NULL,
  claimed_at INTEGER NOT NULL, stands_at INTEGER NOT NULL,
  standing_x REAL, standing_z REAL, standing_shape TEXT, standing_colour TEXT
);
ALTER TABLE players ADD COLUMN asleep_at INTEGER;
`,
};

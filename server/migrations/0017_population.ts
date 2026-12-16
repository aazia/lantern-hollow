// Migration 17: the hollow's creature population (survival.md §16.4): every species' count and, with DNA on, every
// individual. One row, saved by the hourly ecology step and by every hunt (in the hunt's own transaction).
export default {
  id: 17,
  name: 'population',
  sql: `
CREATE TABLE population (
  id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL, version INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
`,
};

// Migration 32: the town project's events (docs/design/specs/town-project-v1.md; src/sim/town-events.ts). One row per
// event: its evenings as JSON, which evening is next or under way, its state, the NPCs it gathered (and where they
// stand), and the steward (people layer, later). town_event_seen: which players were there, per evening. 30 and 31
// are backend1's (bug reports, account delete): this merges after both.
export default {
  id: 32,
  name: 'town_events',
  sql: `
CREATE TABLE town_events (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  season TEXT NOT NULL,
  place TEXT NOT NULL,
  sessions TEXT NOT NULL,
  session INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL CHECK (state IN ('announced', 'happening', 'done', 'fizzled')),
  gathered TEXT NOT NULL DEFAULT '[]',
  steward TEXT,
  phase INTEGER NOT NULL DEFAULT 0,
  text TEXT,
  created_at INTEGER NOT NULL,
  ended_at INTEGER
);
CREATE INDEX town_events_state ON town_events (state, created_at);
CREATE TABLE town_event_seen (
  event_id TEXT NOT NULL,
  session INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL,
  PRIMARY KEY (event_id, session, player_id)
);
`,
};

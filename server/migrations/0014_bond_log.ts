// Migration 14: bond_events becomes the full friendship change log for Azia's relationship panel (decision #161:
// relationship values are never shown to players; admin only). Each change says what moved it (a judged turn, a
// deal kept or broken, decay, an admin fix), which turn, the judge's scores and flags, and whether the daily cap bit.
export default {
  id: 14,
  name: 'bond_log',
  sql: `
ALTER TABLE bond_events ADD COLUMN kind TEXT NOT NULL DEFAULT 'judge';
ALTER TABLE bond_events ADD COLUMN turn_id TEXT;
ALTER TABLE bond_events ADD COLUMN scores TEXT;
ALTER TABLE bond_events ADD COLUMN flags TEXT;
ALTER TABLE bond_events ADD COLUMN capped INTEGER NOT NULL DEFAULT 0;
`,
};

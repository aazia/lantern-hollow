// Migration 35: invite codes (accounts.md §17). Only a code's SHA-256 is stored; the code itself is shown to Azia once,
// in the admin view, and is never logged. `player_id`: the account it made (unlinked if that account is deleted).
// `reserved_for`: the email that typed it, for the few minutes until its socket connects (cleared when used).
export default {
  id: 35,
  name: 'invites',
  sql: `
CREATE TABLE invites (
  id TEXT PRIMARY KEY, code_hash TEXT NOT NULL UNIQUE, label TEXT NOT NULL, created_at INTEGER NOT NULL,
  expires_at INTEGER, used_at INTEGER, player_id TEXT, revoked_at INTEGER, reserved_for TEXT, reserved_until INTEGER
);
`,
};

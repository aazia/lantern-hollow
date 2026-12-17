// Migration 31: deleted accounts (backend.md §20.10), by a salted hash of the email only: that an account was deleted,
// so a restored backup has it deleted again, and whether it was banned, so deleting can't dodge a ban.
export default {
  id: 31,
  name: 'deleted_accounts',
  sql: `
CREATE TABLE deleted_accounts (email_hash TEXT PRIMARY KEY, at INTEGER NOT NULL, banned INTEGER NOT NULL DEFAULT 0);
`,
};

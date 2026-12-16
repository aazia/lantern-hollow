// Migration 7: filing guard (living-npcs.md §14.12a; decisions 2026-12-15). Who approved each change, and every
// prompt already filed by its sha256, so the same prompt never becomes two GitHub issues.
export default {
  id: 7,
  name: 'filing_guard',
  sql: `
ALTER TABLE change_requests ADD COLUMN approved_by TEXT;
CREATE TABLE filed_prompts (
  prompt_sha TEXT PRIMARY KEY, issue_url TEXT NOT NULL, issue_number INTEGER NOT NULL, at INTEGER NOT NULL
);
`,
};

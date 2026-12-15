// Migration 6: change requests become reviewed prompts (living-npcs.md §14.12a). Azia plans a change with the
// Well-keeper, Opus writes the Claude Code prompt, she approves it, and only then is it filed and run.
export default {
  id: 6,
  name: 'prompts',
  sql: `
ALTER TABLE change_requests ADD COLUMN prompt_sha TEXT;
ALTER TABLE change_requests ADD COLUMN issue_number INTEGER;
ALTER TABLE change_requests ADD COLUMN stage TEXT;
ALTER TABLE change_requests ADD COLUMN pr_url TEXT;
ALTER TABLE change_requests ADD COLUMN summary TEXT;
UPDATE change_requests SET status = 'unplanned' WHERE status IN ('queued', 'filing');
UPDATE admin_actions SET status = 'declined', result = 'Replaced by planning prompts with the Well-keeper.'
  WHERE status = 'proposed' AND kind = 'file_change';
`,
};

// Bug reports from players (⚙ → Report a bug): a 'bug' petition in the wishing well, the report with what the game
// knew, and, on a live game only, a GitHub issue filed from the alarm. The player's words never reach a prompt here.
import type { BugContext } from '../../shared/messages.ts';
import { anonymise, petitionKey } from '../../src/sim/petitions.ts';
import { BUGS, bugIssueBody, bugIssueTitle, bugRefusal } from '../../src/sim/bugs.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Github } from '../github.ts';
import type { Sql } from '../sql.ts';

const DAY = 86_400_000;

export class BugReports {
  constructor(private readonly d: { sql: Sql; clock: Clock; log: (e: Record<string, unknown>) => void }) {}

  /** Take a report: into the well (merged with the same words, as NPC petitions are) and queued for GitHub. */
  file(playerId: string, text: string, context: BugContext): { id: string } | { error: 'too_often' } {
    const { sql, clock } = this.d;
    const now = clock.now();
    const count = (where: string, ...args: (string | number)[]) =>
      sql.one<{ n: number }>(`SELECT COUNT(*) AS n FROM bug_reports WHERE ${where}`, ...args)?.n ?? 0;
    const why = bugRefusal({
      mine24h: count('player_id = ? AND at > ?', playerId, now - DAY),
      town24h: count('at > ?', now - DAY),
    });
    if (why) return { error: why };
    const names = sql.all<{ name: string }>('SELECT name FROM players').map((p) => p.name);
    const summary = anonymise(text, names); // the well shows no names (§14.12 privacy)
    const key = petitionKey('bug', summary);
    const id = `bug_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const ctx = {
      ...context,
      pos: { x: Math.round(context.pos.x * 10) / 10, z: Math.round(context.pos.z * 10) / 10 },
    };
    return sql.tx(() => {
      let petitionId = sql.one<{ id: string }>('SELECT id FROM petitions WHERE key = ?', key)?.id;
      if (petitionId) {
        sql.run('UPDATE petitions SET count = count + 1, updated_at = ? WHERE id = ?', now, petitionId);
      } else {
        petitionId = `pt_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        sql.run(
          "INSERT INTO petitions (id, npc_id, type, key, summary, created_at, updated_at) VALUES (?, 'settler', 'bug', ?, ?, ?, ?)",
          petitionId,
          key,
          summary,
          now,
          now,
        );
      }
      sql.run(
        'INSERT INTO bug_reports (id, player_id, petition_id, text, context, at) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        playerId,
        petitionId,
        text,
        JSON.stringify(ctx),
        now,
      );
      return { id };
    });
  }

  /**
   * File queued reports as GitHub issues (live game only; the caller passes GitHub only then). Each is claimed
   * ('filing') before the call, so two runs can't file it twice; a claim that never finished is tried again later.
   */
  async fileIssues(github: Github | undefined): Promise<void> {
    if (!github) return;
    const { sql, clock, log } = this.d;
    const now = clock.now();
    const filedToday =
      sql.one<{ n: number }>(
        "SELECT COUNT(*) AS n FROM bug_reports WHERE issue_status = 'filed' AND tried_at > ?",
        now - DAY,
      )?.n ?? 0;
    const room = BUGS.issuesPerDay - filedToday;
    const due = sql.all<{ id: string; petition_id: string; text: string; context: string; at: number }>(
      `SELECT id, petition_id, text, context, at FROM bug_reports
       WHERE (issue_status = 'queued' OR issue_status = 'filing') AND tried_at < ? ORDER BY at LIMIT ?`,
      now - BUGS.retryMs,
      Math.max(0, Math.min(room, 5)),
    );
    for (const r of due) {
      sql.run("UPDATE bug_reports SET issue_status = 'filing', tried_at = ? WHERE id = ?", now, r.id);
      try {
        const body = bugIssueBody({
          id: r.id,
          petitionId: r.petition_id,
          at: r.at,
          text: r.text,
          context: JSON.parse(r.context) as BugContext,
        });
        const issue = await github.createIssue(bugIssueTitle(r.id), body, ['bug']);
        sql.run("UPDATE bug_reports SET issue_status = 'filed', issue_url = ? WHERE id = ?", issue.url, r.id);
        log({ ev: 'bug_filed', id: r.id, issue: issue.number });
      } catch (e) {
        log({ ev: 'bug_file_failed', id: r.id, error: e instanceof Error ? e.message : String(e) });
      }
    }
  }

  /** For Azia's admin view: the latest reports with their context and issue. */
  recent(limit = 50): Record<string, unknown>[] {
    return this.d.sql
      .all<{
        id: string;
        player_id: string;
        petition_id: string;
        text: string;
        context: string;
        at: number;
        issue_status: string;
        issue_url: string | null;
      }>(
        'SELECT id, player_id, petition_id, text, context, at, issue_status, issue_url FROM bug_reports ORDER BY at DESC LIMIT ?',
        limit,
      )
      .map((r) => ({ ...r, context: JSON.parse(r.context) as unknown }));
  }
}

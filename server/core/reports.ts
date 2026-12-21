// Reports to the wishing well on the server (specs/trials.md §1–2; migration 18). Private: the reported player is
// never told, nothing shows in the world, and names reach only Azia's admin view, never the logs. Rules:
// src/sim/reports.ts.
import { heardBy, hideWellbeing, REPORTS, reportProblem, type ChatLine } from '../../src/sim/reports.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

/** Azia's choices (trials §2). `dismiss_bad_faith` also pauses the reporter's reporting for 30 days. */
export type Decision =
  | { action: 'dismiss' }
  | { action: 'dismiss_bad_faith' }
  | { action: 'warn'; text: string }
  | { action: 'ban' };

/** Who warns, in the world: the warden fairies. [DEFAULT, Azia to confirm] */
export const WARN_FROM = 'The Upper Years';

export interface Snapshot {
  /** Where each of them was when the report went in. */
  where: { playerId: string; x: number; z: number }[];
  chat: ChatLine[];
  /** Camps either pitched in the window. */
  camps: { playerId: string; x: number; z: number; at: number }[];
  /** Voice timeline of the two (plan A4): who joined, started and stopped talking, and whether the other was in
   *  earshot. Never audio, and nobody else's ids. Missing on reports made before voice. */
  voice?: { at: number; playerId: string; kind: string; heardOther?: boolean }[];
}

export class ReportStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  /** Settlers who are online together within ~20 m shared a place (at most once a minute per pair). */
  noteTogether(players: readonly { id: string; x: number; z: number }[]): void {
    const now = this.clock.now();
    for (let i = 0; i < players.length; i++)
      for (let j = i + 1; j < players.length; j++) {
        const p = players[i],
          q = players[j];
        if (!p || !q || Math.hypot(p.x - q.x, p.z - q.z) > REPORTS.togetherRadiusM) continue;
        const [a, b] = p.id < q.id ? [p.id, q.id] : [q.id, p.id];
        this.sql.run(
          `INSERT INTO together (a, b, last_at) VALUES (?, ?, ?)
           ON CONFLICT (a, b) DO UPDATE SET last_at = excluded.last_at WHERE excluded.last_at - together.last_at >= ?`,
          a,
          b,
          now,
          REPORTS.togetherEveryMs,
        );
      }
  }

  /** Public `say` chat, kept 7 days for report snapshots. Whispers are never stored. */
  logChat(playerId: string, x: number, z: number, text: string): void {
    this.sql.run(
      'INSERT INTO chat_log (at, player_id, x, z, text) VALUES (?, ?, ?, ?, ?)',
      this.clock.now(),
      playerId,
      x,
      z,
      text,
    );
  }

  /** Once a day: chat older than 7 days and stale pairs go. Returns how many chat lines went. */
  purge(): number {
    const now = this.clock.now();
    const n =
      this.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log WHERE at < ?', now - REPORTS.chatKeepMs)
        ?.n ?? 0;
    this.sql.run('DELETE FROM chat_log WHERE at < ?', now - REPORTS.chatKeepMs);
    this.sql.run('DELETE FROM together WHERE last_at < ?', now - REPORTS.togetherWithinMs);
    this.sql.run('DELETE FROM report_pauses WHERE until < ?', now);
    return n;
  }

  /** A report goes into the well, or the reason it can't. */
  report(
    reporter: string,
    reported: string,
    reason: string,
    where: Snapshot['where'],
    camps: Snapshot['camps'],
    voice: Snapshot['voice'] = [],
  ): { id: string } | { error: string } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const [a, b] = reporter < reported ? [reporter, reported] : [reported, reporter];
      const problem = reportProblem({
        reporter,
        reported,
        reason,
        now,
        lastTogether:
          this.sql.one<{ t: number }>('SELECT last_at AS t FROM together WHERE a = ? AND b = ?', a, b)?.t ??
          null,
        recent:
          this.sql.one<{ n: number }>(
            'SELECT COUNT(*) AS n FROM reports WHERE reporter = ? AND at > ?',
            reporter,
            now - 7 * 86_400_000,
          )?.n ?? 0,
        openAboutThem: !!this.sql.one(
          "SELECT 1 AS x FROM reports WHERE reporter = ? AND reported = ? AND status = 'open'",
          reporter,
          reported,
        ),
        pausedUntil:
          this.sql.one<{ u: number }>('SELECT until AS u FROM report_pauses WHERE player_id = ?', reporter)
            ?.u ?? null,
        reportedExists: !!this.sql.one('SELECT 1 AS x FROM players WHERE id = ?', reported),
      });
      if (problem) return { error: problem };
      const lines = this.sql
        .all<{ at: number; player_id: string; name: string | null; x: number; z: number; text: string }>(
          `SELECT c.at, c.player_id, p.name, c.x, c.z, c.text FROM chat_log c LEFT JOIN players p ON p.id = c.player_id
           WHERE c.at >= ? ORDER BY c.at`,
          now - REPORTS.snapshotMs,
        )
        .map((l) => ({
          at: l.at,
          playerId: l.player_id,
          name: l.name ?? 'someone',
          x: l.x,
          z: l.z,
          text: l.text,
        }));
      const snapshot: Snapshot = {
        where,
        chat: heardBy(lines, where),
        camps,
        ...(voice.length && { voice }),
      };
      const n = this.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM reports')?.n ?? 0;
      const id = `r_${now.toString(36)}_${n.toString(36)}`;
      this.sql.run(
        'INSERT INTO reports (id, at, reporter, reported, reason, snapshot) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        now,
        reporter,
        reported,
        reason.trim(),
        JSON.stringify(snapshot),
      );
      return { id };
    });
  }

  /**
   * Azia's view: open reports first, with names, and anything touching wellbeing hidden (§16.10 is never a report).
   * `wellbeing` marks a report where something was hidden: it can never go to a trial.
   */
  list() {
    const rows = this.sql.all<{
      id: string;
      at: number;
      reporter: string;
      reported: string;
      reason: string;
      snapshot: string;
      status: string;
      decided_at: number | null;
      rn: string | null;
      dn: string | null;
    }>(
      `SELECT r.*, a.name AS rn, b.name AS dn FROM reports r
       LEFT JOIN players a ON a.id = r.reporter LEFT JOIN players b ON b.id = r.reported
       ORDER BY (r.status = 'open') DESC, r.at DESC LIMIT 200`,
    );
    return rows.map((r) => {
      const snap = JSON.parse(r.snapshot) as Snapshot;
      const alerted = new Set(
        this.sql
          .all<{ p: string }>(
            'SELECT DISTINCT player_id AS p FROM wellbeing_alerts WHERE at BETWEEN ? AND ?',
            r.at - REPORTS.snapshotMs,
            r.at + 60_000,
          )
          .map((x) => x.p),
      );
      const reason = hideWellbeing([{ text: r.reason, playerId: r.reporter }], alerted);
      const chat = hideWellbeing(snap.chat, alerted);
      const wellbeing = reason.hid || chat.hid;
      if (wellbeing && !this.sql.one('SELECT 1 AS x FROM reports WHERE id = ? AND wellbeing = 1', r.id))
        this.sql.run('UPDATE reports SET wellbeing = 1 WHERE id = ?', r.id);
      return {
        id: r.id,
        at: r.at,
        status: r.status,
        decidedAt: r.decided_at,
        reporter: { id: r.reporter, name: r.rn ?? 'someone' },
        reported: { id: r.reported, name: r.dn ?? 'someone' },
        reason: reason.items[0]?.text ?? '',
        snapshot: { ...snap, chat: chat.items },
        wellbeing,
        trialAllowed: false, // no trials in v1; never for a wellbeing report
      };
    });
  }

  /** Azia decides. Returns the player to disconnect on a ban, or an error. */
  decide(id: string, d: Decision, by: string): { ok: true; ban?: string } | { error: string } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const r = this.sql.one<{ reporter: string; reported: string; status: string }>(
        'SELECT reporter, reported, status FROM reports WHERE id = ?',
        id,
      );
      if (!r) return { error: 'no such report' };
      if (r.status !== 'open') return { error: 'already decided' };
      const status =
        d.action === 'dismiss'
          ? 'dismissed'
          : d.action === 'dismiss_bad_faith'
            ? 'bad_faith'
            : d.action === 'warn'
              ? 'warned'
              : 'banned';
      this.sql.run(
        'UPDATE reports SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?',
        status,
        now,
        by,
        id,
      );
      // The audit log keeps ids only: names stay in Azia's view (§15).
      this.sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        now,
        by,
        `report_${status}`,
        id,
      );
      if (d.action === 'dismiss_bad_faith')
        this.sql.run(
          'INSERT OR REPLACE INTO report_pauses (player_id, until) VALUES (?, ?)',
          r.reporter,
          now + REPORTS.badFaithPauseMs,
        );
      if (d.action === 'warn')
        this.sql.run(
          'INSERT INTO notices (id, player_id, from_name, text, at) VALUES (?, ?, ?, ?, ?)',
          `n_${id}`,
          r.reported,
          WARN_FROM,
          d.text,
          now,
        );
      if (d.action === 'ban') {
        this.sql.run('INSERT OR REPLACE INTO bans (player_id, at, by) VALUES (?, ?, ?)', r.reported, now, by);
        return { ok: true, ban: r.reported };
      }
      return { ok: true };
    });
  }

  banned(playerId: string): boolean {
    return !!this.sql.one('SELECT 1 AS x FROM bans WHERE player_id = ?', playerId);
  }

  /** Notices waiting for this player (Azia's warnings), marked delivered. */
  takeNotices(playerId: string): { from: string; text: string }[] {
    const rows = this.sql.all<{ id: string; from_name: string; text: string }>(
      'SELECT id, from_name, text FROM notices WHERE player_id = ? AND delivered_at IS NULL ORDER BY at',
      playerId,
    );
    for (const r of rows)
      this.sql.run('UPDATE notices SET delivered_at = ? WHERE id = ?', this.clock.now(), r.id);
    return rows.map((r) => ({ from: r.from_name, text: r.text }));
  }
}

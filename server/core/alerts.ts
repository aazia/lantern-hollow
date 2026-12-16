// Wellbeing alerts for Azia (survival.md §16.10). A player said they are going to kill themselves: she is told at
// once in the admin view, with the player, the time, the NPC, the message and the few lines before it. This table is
// the only place that message is kept. It is admin-only and never goes into any prompt, and its text is cleared a
// while after she has seen it (SIM_CONFIG.wellbeing.alertKeepDays).
import type { WellbeingAlert } from '../../shared/messages.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import type { Rng } from '../../src/sim/rng.ts';
import type { Sql } from '../sql.ts';

const DAY_MS = 86_400_000;

type Row = {
  id: string;
  at: number;
  player_id: string;
  player_name: string;
  npc_id: string;
  text: string;
  context: string;
  source: 'model' | 'keyword';
};

const toAlert = (r: Row): WellbeingAlert => ({
  id: r.id,
  at: r.at,
  playerId: r.player_id,
  playerName: r.player_name,
  npcId: r.npc_id,
  text: r.text,
  context: JSON.parse(r.context) as WellbeingAlert['context'],
  source: r.source,
});

/** Store the alert with the conversation's last few lines (read before the care line is forgotten). */
export function recordAlert(
  sql: Sql,
  clock: Clock,
  rng: Rng,
  a: Omit<WellbeingAlert, 'id' | 'at' | 'context'>,
  /** The triggering line's id in `lines`, left out of the context. */
  lineId: string,
): WellbeingAlert {
  const context = sql
    .all<{ speaker_name: string; text: string }>(
      `SELECT speaker_name, text FROM (SELECT speaker_name, text, at, rowid AS r FROM lines WHERE npc_id = ?
         AND player_id = ? AND id != ? ORDER BY at DESC, rowid DESC LIMIT ?) ORDER BY at, r`,
      a.npcId,
      a.playerId,
      lineId,
      SIM_CONFIG.wellbeing.alertContextLines,
    )
    .map((r) => ({ speaker: r.speaker_name, text: r.text }));
  const now = clock.now();
  const id = `wa_${now.toString(36)}${rng.int(2 ** 30).toString(36)}`;
  const alert: WellbeingAlert = { ...a, id, at: now, context };
  sql.run(
    `INSERT INTO wellbeing_alerts (id, at, player_id, player_name, npc_id, text, context, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    alert.id,
    alert.at,
    alert.playerId,
    alert.playerName,
    alert.npcId,
    alert.text,
    JSON.stringify(context),
    alert.source,
  );
  return alert;
}

/** Alerts Azia hasn't marked seen, newest first. */
export function unseenAlerts(sql: Sql): WellbeingAlert[] {
  return sql.all<Row>('SELECT * FROM wellbeing_alerts WHERE seen_at IS NULL ORDER BY at DESC').map(toAlert);
}

/** Every alert still holding its text, newest first (the admin API). */
export function allAlerts(sql: Sql): (WellbeingAlert & { seenAt: number | null })[] {
  return sql
    .all<Row & { seen_at: number | null }>("SELECT * FROM wellbeing_alerts WHERE text != '' ORDER BY at DESC")
    .map((r) => ({ ...toAlert(r), seenAt: r.seen_at }));
}

/** She has seen it. Audited. Returns false if there is no such alert. */
export function markSeen(sql: Sql, clock: Clock, id: string, actor: string): boolean {
  return sql.tx(() => {
    const found = sql.one<{ id: string }>('SELECT id FROM wellbeing_alerts WHERE id = ?', id);
    if (!found) return false;
    sql.run(
      'UPDATE wellbeing_alerts SET seen_at = COALESCE(seen_at, ?), seen_by = COALESCE(seen_by, ?) WHERE id = ?',
      clock.now(),
      actor,
      id,
    );
    sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      clock.now(),
      actor,
      'wellbeing_alert_seen',
      id,
    );
    return true;
  });
}

/** Clear the words of alerts seen long enough ago (the row stays: that an alert happened, and when). */
export function purgeSeenAlerts(sql: Sql, clock: Clock): void {
  sql.run(
    "UPDATE wellbeing_alerts SET text = '', context = '[]' WHERE seen_at IS NOT NULL AND seen_at < ? AND text != ''",
    clock.now() - SIM_CONFIG.wellbeing.alertKeepDays * DAY_MS,
  );
}

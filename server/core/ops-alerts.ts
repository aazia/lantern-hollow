// Ops alerts (engineering.md §19.10): what Azia should know about the running world. Shown in the admin view
// (`/admin/ops-alerts`); pushed elsewhere only once she has chosen how (part 3). `detail` is numbers and ids only: no
// player text, ever (security.md §15, survival.md §16.10).
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';
import { getMeta, setMeta } from '../migrations/index.ts';

export const OPS_KINDS = [
  /** Monthly AI spend crossed 50% or 80% of the budget. */
  'budget',
  /** The hard daily cap refused a call today. */
  'hard_day',
  /** The world stopped ticking (the watchdog found the last tick stale, or a gap showed on boot). */
  'tick_stalled',
  /** A player's line looked like a prompt injection (security.md §15). */
  'injection_hit',
  /** AI calls failing in a burst (the circuit opened), or jobs dead-lettered. */
  'error_spike',
  'job_dead',
  /** The nightly backup failed (backend.md §20.9). */
  'backup_failed',
  /** An account deletion left them named and rolled back (backend.md §20.10). */
  'account_delete_failed',
] as const;
export type OpsKind = (typeof OPS_KINDS)[number];

/** The world counts as stopped when its last tick is older than this (it ticks at least every minute). */
export const OPS_STALE_MS = 3 * 60_000;
/** On boot, a gap this long since the last tick is reported too. */
export const OPS_BOOT_GAP_MS = 10 * 60_000;

/** A repeat of an unseen alert of the same kind within this window is counted, not added. */
export const OPS_DEDUPE_MS = 6 * 3_600_000;

/**
 * Pushes to Azia (part 3, Azia 2026-12-17): an issue in her private alerts repo, which GitHub emails her. At most one
 * per kind per 6 hours; a wellbeing ping at most once an hour. Numbers only, and never player text: a wellbeing ping
 * says only that one is waiting in the admin view.
 */
export const OPS_PUSH_MS = 6 * 3_600_000;
export const WELLBEING_PUSH_MS = 3_600_000;
export const WELLBEING_PING = 'A wellbeing alert is waiting in the admin view';

/** Where a push goes: title and body, both free of player text and ids. */
export type AlertPush = (title: string, body: string) => void;

export interface OpsAlert {
  id: string;
  at: number;
  lastAt: number;
  kind: OpsKind;
  detail: Record<string, number | string | boolean>;
  count: number;
  seenAt: number | null;
  seenBy: string | null;
}

export class OpsAlerts {
  constructor(
    private readonly d: {
      sql: Sql;
      clock: Clock;
      log?: (e: Record<string, unknown>) => void;
      push?: AlertPush;
    },
  ) {}

  /** Push to Azia, throttled per kind (meta `ops_push:<kind>`). Ops pushes carry numbers only, never ids. */
  ping(kind: OpsKind | 'wellbeing', detail: Record<string, number | string | boolean> = {}): boolean {
    const { sql, clock, push } = this.d;
    if (!push) return false;
    const now = clock.now();
    const key = `ops_push:${kind}`;
    const every = kind === 'wellbeing' ? WELLBEING_PUSH_MS : OPS_PUSH_MS;
    if (now - Number(getMeta(sql, key) ?? 0) < every) return false;
    setMeta(sql, key, String(now));
    if (kind === 'wellbeing') {
      push(WELLBEING_PING, WELLBEING_PING);
      return true;
    }
    const numbers = Object.entries(detail).filter(([, v]) => typeof v !== 'string');
    push(
      `Lantern Hollow: ${kind.replace(/_/g, ' ')}`,
      [
        `An ops alert (${kind}) is waiting in the admin view.`,
        ...numbers.map(([k, v]) => `- ${k}: ${String(v)}`),
        `At most one of these per kind every ${OPS_PUSH_MS / 3_600_000} hours.`,
      ].join('\n'),
    );
    return true;
  }

  /** Raise (or count again) an alert. Returns whether it's new (a fresh row), for a push to follow. */
  raise(kind: OpsKind, detail: Record<string, number | string | boolean> = {}): boolean {
    const { sql, clock } = this.d;
    const now = clock.now();
    const json = JSON.stringify(detail).slice(0, 500);
    const open = sql.one<{ id: string }>(
      'SELECT id FROM ops_alerts WHERE kind = ? AND seen_at IS NULL AND last_at >= ? ORDER BY last_at DESC LIMIT 1',
      kind,
      now - OPS_DEDUPE_MS,
    );
    this.d.log?.({ ev: 'ops_alert', kind, ...detail });
    this.ping(kind, detail);
    if (open) {
      sql.run(
        'UPDATE ops_alerts SET count = count + 1, last_at = ?, detail = ? WHERE id = ?',
        now,
        json,
        open.id,
      );
      return false;
    }
    sql.run(
      'INSERT INTO ops_alerts (id, at, kind, detail, last_at) VALUES (?, ?, ?, ?, ?)',
      `oa_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      now,
      kind,
      json,
      now,
    );
    return true;
  }

  /** Newest first: unseen ones, then the last 50 seen. */
  all(): OpsAlert[] {
    return this.d.sql
      .all<{
        id: string;
        at: number;
        last_at: number;
        kind: OpsKind;
        detail: string;
        count: number;
        seen_at: number | null;
        seen_by: string | null;
      }>(
        'SELECT * FROM (SELECT * FROM ops_alerts WHERE seen_at IS NULL UNION ALL SELECT * FROM (SELECT * FROM ops_alerts WHERE seen_at IS NOT NULL ORDER BY last_at DESC LIMIT 50)) ORDER BY seen_at IS NOT NULL, last_at DESC',
      )
      .map((r) => ({
        id: r.id,
        at: r.at,
        lastAt: r.last_at,
        kind: r.kind,
        detail: JSON.parse(r.detail) as OpsAlert['detail'],
        count: r.count,
        seenAt: r.seen_at,
        seenBy: r.seen_by,
      }));
  }

  seen(id: string, by: string): boolean {
    const had = !!this.d.sql.one('SELECT 1 AS x FROM ops_alerts WHERE id = ? AND seen_at IS NULL', id);
    if (had)
      this.d.sql.run(
        'UPDATE ops_alerts SET seen_at = ?, seen_by = ? WHERE id = ?',
        this.d.clock.now(),
        by,
        id,
      );
    return had;
  }
}

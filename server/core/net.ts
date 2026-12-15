import type { ServerMessage, ServerPayload } from '../../shared/messages.ts';
import { PROTOCOL_VERSION } from '../../shared/protocol.ts';
import type { Sql } from '../sql.ts';

/** How the core reaches connected clients. The DO implements it with hibernating WebSockets. */
export interface Transmit {
  /** null = everyone connected. */
  deliver(playerId: string | null, msg: ServerMessage, exceptPlayerId?: string): void;
  connected(): string[];
}

const OUTBOX_KEEP = 500;

/**
 * Reliable messages go through the outbox so a reconnecting client can catch up from its seqAck (§20.4).
 * Movement snapshots are latest-state-wins and skip it (seq 0).
 */
export class Outbox {
  constructor(
    private readonly sql: Sql,
    private readonly tx: Transmit,
  ) {}

  reliable(to: string | null, payload: ServerPayload, nowMs: number, except?: string): number {
    const row = this.sql.one<{ seq: number }>(
      'INSERT INTO outbox (player_id, body, at) VALUES (?, ?, ?) RETURNING seq',
      to,
      JSON.stringify(payload),
      nowMs,
    );
    const seq = row?.seq ?? 0;
    this.tx.deliver(to, { ...payload, v: PROTOCOL_VERSION, seq } as ServerMessage, except);
    return seq;
  }

  unsequenced(to: string | null, payload: ServerPayload, except?: string): void {
    this.tx.deliver(to, { ...payload, v: PROTOCOL_VERSION, seq: 0 } as ServerMessage, except);
  }

  /** Messages for this player after seqAck, or null if the outbox no longer reaches back that far. */
  since(playerId: string, seqAck: number): ServerMessage[] | null {
    const oldest = this.sql.one<{ s: number | null }>('SELECT MIN(seq) AS s FROM outbox')?.s ?? null;
    if (oldest !== null && seqAck < oldest - 1) return null;
    return this.sql
      .all<{ seq: number; body: string }>(
        'SELECT seq, body FROM outbox WHERE seq > ? AND (player_id IS NULL OR player_id = ?) ORDER BY seq',
        seqAck,
        playerId,
      )
      .map(
        (r) =>
          ({ ...(JSON.parse(r.body) as ServerPayload), v: PROTOCOL_VERSION, seq: r.seq }) as ServerMessage,
      );
  }

  latestSeq(): number {
    return this.sql.one<{ s: number | null }>('SELECT MAX(seq) AS s FROM outbox')?.s ?? 0;
  }

  trim(): void {
    this.sql.run('DELETE FROM outbox WHERE seq <= (SELECT MAX(seq) FROM outbox) - ?', OUTBOX_KEEP);
  }
}

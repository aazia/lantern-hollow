// Ghosts on the server (survival.md §16.6; migration 21). Rules: src/sim/ghost.ts and backend2's
// src/sim/skills/embodiment.ts. One open ghost per player; every death stays as a row for Azia's admin view.
import { GHOST, ghostTimeLeft, type DeathCause, type GhostClock } from '../../src/sim/ghost.ts';
import {
  practiseEmbodiment,
  embodimentProgress,
  type EmbodimentStep,
} from '../../src/sim/skills/embodiment.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export interface GhostRow {
  id: string;
  player_id: string;
  died_at: number;
  cause: DeathCause;
  x: number;
  z: number;
  spent_ms: number;
  online_since: number | null;
  attempts: number;
  last_attempt: number;
  ended_at: number | null;
  ended: 'returned' | 'final' | null;
}

export const clockOf = (g: GhostRow): GhostClock => ({
  diedAt: g.died_at,
  spentMs: g.spent_ms,
  onlineSince: g.online_since,
});

export class GhostStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  /** The player's ghost, while they are one. */
  of(playerId: string): GhostRow | undefined {
    return this.sql.one<GhostRow>('SELECT * FROM ghosts WHERE player_id = ? AND ended_at IS NULL', playerId);
  }

  isGhost(playerId: string): boolean {
    return !!this.of(playerId);
  }

  /** They die where they stand and become a ghost (online, so their clock starts running now). */
  die(playerId: string, cause: DeathCause, at: { x: number; z: number }): GhostRow {
    const now = this.clock.now();
    const id = `g_${now.toString(36)}_${playerId.slice(-6)}`;
    this.sql.run(
      `INSERT INTO ghosts (id, player_id, died_at, cause, x, z, online_since) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      playerId,
      now,
      cause,
      at.x,
      at.z,
      now,
    );
    const g = this.of(playerId);
    if (!g) throw new Error('ghost not stored');
    return g;
  }

  /** Online again (for a window that only runs while they play). */
  arrived(playerId: string): void {
    this.sql.run(
      'UPDATE ghosts SET online_since = ? WHERE player_id = ? AND ended_at IS NULL AND online_since IS NULL',
      this.clock.now(),
      playerId,
    );
  }

  /** Gone offline: the time online so far is banked. */
  left(playerId: string): void {
    const g = this.of(playerId);
    if (!g || g.online_since === null) return;
    this.sql.run(
      'UPDATE ghosts SET spent_ms = spent_ms + ?, online_since = NULL WHERE id = ?',
      Math.max(0, this.clock.now() - g.online_since),
      g.id,
    );
  }

  timeLeft(g: GhostRow): number {
    return ghostTimeLeft(clockOf(g), this.clock.now());
  }

  /** A practice attempt (reaching for something). Saved; `embodied` when it's done. */
  practise(
    playerId: string,
  ): { step: EmbodimentStep; stepUp: boolean; counted: boolean; progress: number } | null {
    const g = this.of(playerId);
    if (!g) return null;
    const r = practiseEmbodiment({ attempts: g.attempts, last: g.last_attempt }, this.clock.now());
    this.sql.run('UPDATE ghosts SET attempts = ?, last_attempt = ? WHERE id = ?', r.attempts, r.last, g.id);
    return { step: r.step, stepUp: r.stepUp, counted: r.counted, progress: embodimentProgress(r.attempts) };
  }

  /** Back in their body. */
  returned(playerId: string): void {
    this.sql.run(
      "UPDATE ghosts SET ended_at = ?, ended = 'returned' WHERE player_id = ? AND ended_at IS NULL",
      this.clock.now(),
      playerId,
    );
  }

  /** This life is over (window ran out, or died again too soon): the death row closes as `final`. */
  final(playerId: string): void {
    this.sql.run(
      "UPDATE ghosts SET ended_at = ?, ended = 'final' WHERE player_id = ? AND ended_at IS NULL",
      this.clock.now(),
      playerId,
    );
  }

  /** Ghosts whose window has run out, online or not (the town sweeps them). */
  expired(): GhostRow[] {
    return this.sql
      .all<GhostRow>('SELECT * FROM ghosts WHERE ended_at IS NULL')
      .filter((g) => this.timeLeft(g) <= 0);
  }

  /** When they last came back to life, if they have. */
  lastReturn(playerId: string): number | null {
    return (
      this.sql.one<{ t: number | null }>(
        "SELECT MAX(ended_at) AS t FROM ghosts WHERE player_id = ? AND ended = 'returned'",
        playerId,
      )?.t ?? null
    );
  }

  /** Every death, newest first, for Azia (cause and place; names only in her view, §15). */
  all(): (GhostRow & { name: string | null })[] {
    return this.sql.all<GhostRow & { name: string | null }>(
      `SELECT g.*, p.name FROM ghosts g LEFT JOIN players p ON p.id = g.player_id ORDER BY g.died_at DESC LIMIT 200`,
    );
  }
}

export { GHOST };

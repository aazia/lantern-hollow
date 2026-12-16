// Content levels on the server (src/sim/content-level.ts): each player's level comes from the age they gave at
// sign-up (Azia), kept only as a band. Azia can make someone stricter, never looser. Platform-free; her changes are
// audited.
import { ageBand, type ContentLevel, levelOf } from '../../src/sim/content-level.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export class LevelStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  of(playerId: string): ContentLevel {
    return levelOf(
      this.sql.one<{ content_level: string | null; age_band: string | null }>(
        'SELECT content_level, age_band FROM players WHERE id = ?',
        playerId,
      ),
    );
  }

  /**
   * The age they give at sign-up (accounts.md §17). Under 13: refused, and nothing about them is stored (the caller
   * shows a kind "not yet" and creates no account). Otherwise only the band is kept.
   */
  declareAge(
    playerId: string,
    age: number,
  ): { ok: true; level: ContentLevel } | { ok: false; why: 'too_young' } {
    const band = ageBand(age);
    if (!band) return { ok: false, why: 'too_young' };
    this.sql.run('UPDATE players SET age_band = ? WHERE id = ?', band, playerId);
    return { ok: true, level: this.of(playerId) };
  }

  /** Azia: 'young' holds someone to the young rules whatever they said; 'adult' lifts her hold (their age still
   *  decides). Returns the level now, or undefined for no such player. */
  set(playerId: string, level: ContentLevel, by: string): ContentLevel | undefined {
    return this.sql.tx(() => {
      const n =
        this.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM players WHERE id = ?', playerId)?.n ?? 0;
      if (!n) return undefined;
      this.sql.run(
        'UPDATE players SET content_level = ? WHERE id = ?',
        level === 'young' ? 'young' : null,
        playerId,
      );
      this.sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        this.clock.now(),
        by,
        'set_level',
        JSON.stringify({ playerId, level }),
      );
      return this.of(playerId);
    });
  }

  /** A new life after final death is the same person: the age band and any hold come too. Inside the transaction. */
  carryOver(from: string, to: string): void {
    this.sql.run(
      'UPDATE players SET content_level = (SELECT content_level FROM players WHERE id = ?), age_band = (SELECT age_band FROM players WHERE id = ?) WHERE id = ?',
      from,
      from,
      to,
    );
  }
}

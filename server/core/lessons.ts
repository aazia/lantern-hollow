// The first session's lessons on the server: stored per settler; the rules are src/sim/first-session.ts.
import { advance, LessonState, startLessons, viewOf, type LessonEvent } from '../../src/sim/first-session.ts';
import type { LessonView } from '../../shared/lessons.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export class Lessons {
  /** Who is in the lessons, so a move costs no query for everyone else. null: not in them. */
  private readonly cache = new Map<string, LessonState | null>();

  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  get(playerId: string): LessonState | null {
    let s = this.cache.get(playerId);
    if (s === undefined) {
      const row = this.sql.one<{ state: string }>('SELECT state FROM lessons WHERE player_id = ?', playerId);
      s = row ? LessonState.parse(JSON.parse(row.state)) : null;
      this.cache.set(playerId, s);
    }
    return s;
  }

  private save(playerId: string, s: LessonState): void {
    this.sql.run(
      `INSERT INTO lessons (player_id, state, updated_at) VALUES (?, ?, ?)
       ON CONFLICT (player_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`,
      playerId,
      JSON.stringify(s),
      this.clock.now(),
    );
    this.cache.set(playerId, s);
  }

  /** `homeless`: no tent is standing for them (no free site), so the frog's farewell sends them to pitch one. */
  start(playerId: string, homeless = false): void {
    this.save(playerId, startLessons(homeless));
  }

  /** Drop the cache entry (the row changed under us: account delete, a rolled-back transaction). */
  forget(playerId: string): void {
    this.cache.delete(playerId);
  }

  view(playerId: string): LessonView | null {
    const s = this.get(playerId);
    return s ? viewOf(s) : null;
  }

  /** Apply an event. Returns the card to send when it changed (null: the lessons just ended), else undefined. */
  apply(playerId: string, e: LessonEvent): LessonView | null | undefined {
    const s = this.get(playerId);
    if (!s) return undefined;
    const next = advance(s, e);
    if (next === s) return undefined;
    this.save(playerId, next);
    const [was, is] = [viewOf(s), viewOf(next)];
    return JSON.stringify(was) === JSON.stringify(is) ? undefined : is;
  }
}

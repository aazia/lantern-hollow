// The field guide's rows (plan B2): found species, facts and how they were learned. Rules are src/sim/field-guide.ts.
// Owner data only: nothing here is sent to anyone but the player it belongs to, except a fact they choose to tell.
import type { Sql } from '../sql.ts';
import type { FactRow, GuideRow, How } from '../../src/sim/field-guide.ts';

export class FieldGuide {
  constructor(private readonly sql: Sql) {}

  rows(playerId: string): GuideRow[] {
    return this.sql
      .all<{ species: string; found_at: number | null }>(
        'SELECT species, found_at FROM field_guide WHERE player_id = ?',
        playerId,
      )
      .map((r) => ({ species: r.species, foundAt: r.found_at }));
  }

  facts(playerId: string): FactRow[] {
    return this.sql
      .all<{
        species: string;
        fact: string;
        how: How;
        learned_at: number;
        told_by: string | null;
        confirmed: number;
      }>(
        'SELECT species, fact, how, learned_at, told_by, confirmed FROM field_guide_facts WHERE player_id = ?',
        playerId,
      )
      .map((r) => ({
        species: r.species,
        fact: r.fact,
        how: r.how,
        learnedAt: r.learned_at,
        toldBy: r.told_by,
        confirmed: r.confirmed === 1,
      }));
  }

  has(playerId: string, species: string, fact: string): boolean {
    return !!this.sql.one(
      'SELECT 1 AS x FROM field_guide_facts WHERE player_id = ? AND species = ? AND fact = ?',
      playerId,
      species,
      fact,
    );
  }

  /** Whether you have found this out yourself (only that is yours to pass on: hearsay stays hearsay). */
  confirmed(playerId: string, species: string, fact: string): boolean {
    return !!this.sql.one(
      'SELECT 1 AS x FROM field_guide_facts WHERE player_id = ? AND species = ? AND fact = ? AND confirmed = 1',
      playerId,
      species,
      fact,
    );
  }

  /** You found one yourself (picked, or carry it): a heard-of entry becomes found. Returns whether anything changed. */
  found(playerId: string, species: string, now: number): boolean {
    const had = this.sql.one<{ found_at: number | null }>(
      'SELECT found_at FROM field_guide WHERE player_id = ? AND species = ?',
      playerId,
      species,
    );
    if (had && had.found_at !== null) return false;
    this.sql.run(
      'INSERT OR REPLACE INTO field_guide (player_id, species, found_at) VALUES (?, ?, ?)',
      playerId,
      species,
      now,
    );
    return true;
  }

  /** You saw or tried it yourself: the fact is yours and confirmed (a told one becomes confirmed). */
  learn(
    playerId: string,
    species: string,
    fact: string,
    how: 'experiment' | 'observation',
    now: number,
  ): boolean {
    const had = this.sql.one<{ confirmed: number }>(
      'SELECT confirmed FROM field_guide_facts WHERE player_id = ? AND species = ? AND fact = ?',
      playerId,
      species,
      fact,
    );
    if (had?.confirmed === 1) return false;
    this.sql.run(
      `INSERT INTO field_guide_facts (player_id, species, fact, how, learned_at, told_by, confirmed)
       VALUES (?, ?, ?, ?, ?, NULL, 1)
       ON CONFLICT (player_id, species, fact) DO UPDATE SET how = excluded.how, confirmed = 1`,
      playerId,
      species,
      fact,
      how,
      now,
    );
    return true;
  }

  /** A friend told you: kept as heard, unconfirmed, and the species is heard of if it wasn't known. Never replaces
   *  what you know yourself. Returns whether anything changed. */
  told(to: string, from: string, species: string, fact: string, now: number): boolean {
    if (this.has(to, species, fact)) return false;
    this.sql.run(
      'INSERT OR IGNORE INTO field_guide (player_id, species, found_at) VALUES (?, ?, NULL)',
      to,
      species,
    );
    this.sql.run(
      `INSERT INTO field_guide_facts (player_id, species, fact, how, learned_at, told_by, confirmed)
       VALUES (?, ?, ?, 'told', ?, ?, 0)`,
      to,
      species,
      fact,
      now,
      from,
    );
    return true;
  }

  /** How many tellings this player made since `since` (the hourly limit). */
  toldSince(from: string, since: number): number {
    return (
      this.sql.one<{ n: number }>(
        'SELECT COUNT(*) AS n FROM field_guide_facts WHERE told_by = ? AND learned_at > ?',
        from,
        since,
      )?.n ?? 0
    );
  }
}

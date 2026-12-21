// Simone's tips (plan B6): when she last gave one, which species, and whether they went and picked it.
import type { Sql } from '../sql.ts';

export class Tips {
  constructor(private readonly sql: Sql) {}

  lastAt(playerId: string): number {
    return (
      this.sql.one<{ t: number | null }>('SELECT MAX(given_at) AS t FROM tips WHERE player_id = ?', playerId)
        ?.t ?? 0
    );
  }

  /** Species already pointed out to this settler (none is pointed out twice). */
  given(playerId: string): Set<string> {
    return new Set(
      this.sql
        .all<{ species: string }>('SELECT species FROM tips WHERE player_id = ?', playerId)
        .map((r) => r.species),
    );
  }

  give(
    t: { id: string; playerId: string; npcId: string; species: string; spotId: string; place: string },
    now: number,
  ): void {
    this.sql.run(
      'INSERT INTO tips (id, player_id, npc_id, species, spot_id, place, given_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      t.id,
      t.playerId,
      t.npcId,
      t.species,
      t.spotId,
      t.place,
      now,
    );
  }

  /** They picked this species: any open tip for it is followed. */
  followed(playerId: string, species: string, now: number): void {
    this.sql.run(
      'UPDATE tips SET followed_at = ? WHERE player_id = ? AND species = ? AND followed_at IS NULL',
      now,
      playerId,
      species,
    );
  }
}

// Camps on the server (survival.md §16.2): a claim marker until the next dawn, then the tent stands. One camp per
// player; pitching elsewhere moves the claim, and the old tent comes down at that dawn. Rules: src/sim/tents.ts.
import { nextDawn, type Camp } from '../../src/sim/tents.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export interface TentAt {
  x: number;
  z: number;
  shape: string;
  colour: string;
}

/** What players see of a camp: the standing tent, and/or a claim marker waiting for dawn. */
export interface CampView {
  playerId: string;
  name: string;
  tent?: TentAt;
  claim?: TentAt & { standsAt: number };
}

interface Row {
  player_id: string;
  name: string | null;
  x: number;
  z: number;
  shape: string;
  colour: string;
  stands_at: number;
  standing_x: number | null;
  standing_z: number | null;
  standing_shape: string | null;
  standing_colour: string | null;
}

export class CampStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  private rows(): Row[] {
    return this.sql.all<Row>(
      `SELECT c.*, p.name FROM camps c LEFT JOIN players p ON p.id = c.player_id ORDER BY c.claimed_at`,
    );
  }

  private view(r: Row): CampView {
    const tent: TentAt | undefined =
      r.standing_x !== null && r.standing_z !== null
        ? {
            x: r.standing_x,
            z: r.standing_z,
            shape: r.standing_shape ?? r.shape,
            colour: r.standing_colour ?? r.colour,
          }
        : undefined;
    const same =
      tent && tent.x === r.x && tent.z === r.z && tent.shape === r.shape && tent.colour === r.colour;
    return {
      playerId: r.player_id,
      name: r.name ?? 'a settler',
      ...(tent && { tent }),
      ...(!same && { claim: { x: r.x, z: r.z, shape: r.shape, colour: r.colour, standsAt: r.stands_at } }),
    };
  }

  all(): CampView[] {
    return this.rows().map((r) => this.view(r));
  }

  of(playerId: string): CampView | undefined {
    const r = this.rows().find((x) => x.player_id === playerId);
    return r && this.view(r);
  }

  /** For placement checks: every claim and every standing tent. */
  occupied(): Camp[] {
    return this.rows().flatMap((r) => [
      { playerId: r.player_id, x: r.x, z: r.z, shape: r.shape },
      ...(r.standing_x !== null && r.standing_z !== null
        ? [{ playerId: r.player_id, x: r.standing_x, z: r.standing_z, shape: r.standing_shape ?? r.shape }]
        : []),
    ]);
  }

  /** Claim (or move the claim). It goes up at the next dawn. */
  claim(playerId: string, t: TentAt): CampView {
    const now = this.clock.now();
    this.sql.run(
      `INSERT INTO camps (player_id, x, z, shape, colour, claimed_at, stands_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (player_id) DO UPDATE SET x = excluded.x, z = excluded.z, shape = excluded.shape,
         colour = excluded.colour, claimed_at = excluded.claimed_at, stands_at = excluded.stands_at`,
      playerId,
      t.x,
      t.z,
      t.shape,
      t.colour,
      now,
      nextDawn(now),
    );
    const v = this.of(playerId);
    if (!v) throw new Error('camp vanished');
    return v;
  }

  /** A tent standing at once (a new arrival's home). */
  stand(playerId: string, t: TentAt): void {
    const now = this.clock.now();
    this.sql.run(
      `INSERT INTO camps (player_id, x, z, shape, colour, claimed_at, stands_at, standing_x, standing_z, standing_shape,
         standing_colour) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      playerId,
      t.x,
      t.z,
      t.shape,
      t.colour,
      now,
      now,
      t.x,
      t.z,
      t.shape,
      t.colour,
    );
  }

  /** At dawn: claims whose time has come stand (the old tent, if moved, is gone). Returns whether anything changed. */
  dawn(): boolean {
    const now = this.clock.now();
    const due = this.sql.all<{ player_id: string }>(
      `SELECT player_id FROM camps WHERE stands_at <= ? AND (standing_x IS NULL OR standing_x != x OR standing_z != z
         OR standing_shape != shape OR standing_colour != colour)`,
      now,
    );
    for (const d of due)
      this.sql.run(
        `UPDATE camps SET standing_x = x, standing_z = z, standing_shape = shape, standing_colour = colour
         WHERE player_id = ?`,
        d.player_id,
      );
    return due.length > 0;
  }
}

// Bedside visits on the server (survival.md §16.2; migration 19). Rules: src/sim/bedside.ts. One open visit per
// player; a visit ends fed, whether the scene ran its course or the player closed it or walked away (never trapped).
import { afterTurn, BEDSIDE, newVisit, type Visit } from '../../src/sim/bedside.ts';
import type { Judgement } from '../../shared/judge.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export interface VisitRow {
  player_id: string;
  npc_id: string;
  bed_x: number;
  bed_z: number;
  seat_x: number;
  seat_z: number;
  started_at: number;
  turns: number;
  need: number;
  said: number;
  fed_at: number | null;
  ended_at: number | null;
  weak_since: number | null;
}

export class BedsideStore {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  /** The player's visit that is still going (not yet ended). */
  open(playerId: string): VisitRow | undefined {
    return this.sql.one<VisitRow>('SELECT * FROM bedside WHERE player_id = ? AND ended_at IS NULL', playerId);
  }

  /** The visit this NPC is sitting at, if any. */
  sittingWith(npcId: string): VisitRow | undefined {
    return this.sql.one<VisitRow>('SELECT * FROM bedside WHERE npc_id = ? AND ended_at IS NULL', npcId);
  }

  start(
    playerId: string,
    npcId: string,
    bed: { x: number; z: number },
    seat: { x: number; z: number },
  ): VisitRow {
    const v = newVisit();
    this.sql.run(
      `INSERT OR REPLACE INTO bedside (player_id, npc_id, bed_x, bed_z, seat_x, seat_z, started_at, turns, need, said)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      playerId,
      npcId,
      bed.x,
      bed.z,
      seat.x,
      seat.z,
      this.clock.now(),
      v.turns,
      v.need,
      v.said,
    );
    const row = this.open(playerId);
    if (!row) throw new Error('bedside visit not stored');
    return row;
  }

  /** A player turn in the scene. True when it's time for them to feed you (once). */
  turn(playerId: string, j: Judgement | null): boolean {
    const row = this.open(playerId);
    if (!row || row.fed_at !== null) return false;
    const v: Visit = { turns: row.turns, need: row.need, said: row.said };
    const r = afterTurn(v, j);
    this.sql.run(
      'UPDATE bedside SET turns = ?, need = ?, said = ? WHERE player_id = ?',
      r.visit.turns,
      r.visit.need,
      r.visit.said,
      playerId,
    );
    return r.feed;
  }

  /** Mark fed (by hand, or left by the bed). False if they already were. */
  fed(playerId: string): boolean {
    const now = this.clock.now();
    const row = this.open(playerId);
    if (!row || row.fed_at !== null) return false;
    this.sql.run('UPDATE bedside SET fed_at = ?, weak_since = ? WHERE player_id = ?', now, now, playerId);
    return true;
  }

  /** The scene is over (the talk closed). Returns whether they still had to be fed. */
  end(playerId: string): { unfed: boolean } | undefined {
    const row = this.open(playerId);
    if (!row) return undefined;
    const unfed = row.fed_at === null;
    if (unfed) this.fed(playerId);
    this.sql.run('UPDATE bedside SET ended_at = ? WHERE player_id = ?', this.clock.now(), playerId);
    return { unfed };
  }

  /** When this player's weakness began, while it still lasts. */
  weakSince(playerId: string): number | null {
    const r = this.sql.one<{ w: number | null }>(
      'SELECT weak_since AS w FROM bedside WHERE player_id = ?',
      playerId,
    );
    const w = r?.w ?? null;
    return w !== null && this.clock.now() - w < BEDSIDE.weakMs ? w : null;
  }
}

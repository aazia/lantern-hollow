// NPC errands in SQL (migrations 27, 29 and 38; rules in src/sim/errand.ts). TownCore decides; this only stores.
import type { Sql } from '../sql.ts';
import type { Errand } from '../../src/sim/errand.ts';
import type { XZ } from '../../src/core/collide.ts';

interface Row {
  npc_id: string;
  leg: 'out' | 'home';
  path: string;
  started_at: number;
  arrive_at: number;
  speed_mps: number;
  seat_x: number;
  seat_z: number;
  face_x: number;
  face_z: number;
  paused_route: number;
  kind: 'seat' | 'visit' | 'meet' | 'follow' | 'lead';
  player_id: string | null;
  since: number | null;
  with_npc: string | null;
  talked_at: number | null;
  place: string | null;
}

const fromRow = (r: Row): Errand => ({
  npcId: r.npc_id,
  kind: r.kind,
  ...(r.player_id !== null && { playerId: r.player_id }),
  ...(r.since !== null && { since: r.since }),
  ...(r.with_npc !== null && { with: r.with_npc }),
  ...(r.talked_at !== null && { talkedAt: r.talked_at }),
  ...(r.place !== null && { place: r.place }),
  leg: r.leg,
  path: JSON.parse(r.path) as XZ[],
  startedAt: r.started_at,
  arriveAt: r.arrive_at,
  speedMps: r.speed_mps,
  seat: { x: r.seat_x, z: r.seat_z },
  face: { x: r.face_x, z: r.face_z },
  pausedRoute: r.paused_route === 1,
});

export class ErrandStore {
  constructor(private readonly sql: Sql) {}

  get(npcId: string): Errand | undefined {
    const r = this.sql.one<Row>('SELECT * FROM npc_errands WHERE npc_id = ?', npcId);
    return r && fromRow(r);
  }

  all(): Errand[] {
    return this.sql.all<Row>('SELECT * FROM npc_errands ORDER BY npc_id').map(fromRow);
  }

  put(e: Errand): void {
    this.sql.run(
      `INSERT OR REPLACE INTO npc_errands
         (npc_id, leg, path, started_at, arrive_at, speed_mps, seat_x, seat_z, face_x, face_z, paused_route, kind,
          player_id, since, with_npc, talked_at, place)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e.npcId,
      e.leg,
      JSON.stringify(e.path),
      e.startedAt,
      e.arriveAt,
      e.speedMps,
      e.seat.x,
      e.seat.z,
      e.face.x,
      e.face.z,
      e.pausedRoute ? 1 : 0,
      e.kind,
      e.playerId ?? null,
      e.since ?? null,
      e.with ?? null,
      e.talkedAt ?? null,
      e.place ?? null,
    );
  }

  delete(npcId: string): void {
    this.sql.run('DELETE FROM npc_errands WHERE npc_id = ?', npcId);
  }
}

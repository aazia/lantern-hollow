// Azia's relationship panel (decision #161): every player × NPC's real friendship, how it got there and the band
// the NPC is acting from. Admin only (server/admin.ts); players never see any of this.
import { bandOf, cooledState } from '../../src/sim/standing.ts';
import type { Npc } from '../../src/sim/cast.ts';
import type { Sql } from '../sql.ts';

export const RECENT_PER_PAIR = 20;

export interface RelationshipChange {
  at: number;
  delta: number;
  value: number;
  kind: string;
  turnId: string | null;
  scores: Record<string, number> | null;
  flags: string[] | null;
  capped: boolean;
  reason: string;
}

export interface RelationshipsView {
  npcs: {
    npcId: string;
    name: string;
    players: {
      playerId: string;
      name: string | null;
      value: number;
      highest: number;
      band: string;
      cooled: 'slight' | 'neglect' | null;
      /** Deal trust, −100..100, from kept and broken deals (agreements.md §21.3). Never sent to players. */
      trust: number;
      recent: RelationshipChange[];
    }[];
  }[];
}

const parse = <T>(s: string | null): T | null => {
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
};

export function relationshipsView(sql: Sql, npcs: readonly Npc[], now: number): RelationshipsView {
  return {
    npcs: npcs.map((npc) => ({
      npcId: npc.id,
      name: npc.name,
      players: sql
        .all<{ other_id: string; value: number; name: string | null }>(
          `SELECT b.other_id, b.value, p.name FROM bonds b LEFT JOIN players p ON p.id = b.other_id
           WHERE b.npc_id = ? AND b.other_kind = 'player' ORDER BY b.value DESC`,
          npc.id,
        )
        .map((b) => {
          const hist = sql.one<{ hi: number | null; loss: number | null }>(
            `SELECT MAX(value) AS hi, MAX(CASE WHEN delta < 0 AND kind = 'judge' THEN at END) AS loss
             FROM bond_events WHERE npc_id = ? AND other_kind = 'player' AND other_id = ?`,
            npc.id,
            b.other_id,
          );
          const highest = Math.max(hist?.hi ?? 0, b.value);
          const recent = sql
            .all<{
              at: number;
              delta: number;
              value: number;
              kind: string;
              turn_id: string | null;
              scores: string | null;
              flags: string | null;
              capped: number;
              reason: string;
            }>(
              `SELECT at, delta, value, kind, turn_id, scores, flags, capped, reason FROM bond_events
               WHERE npc_id = ? AND other_kind = 'player' AND other_id = ? ORDER BY at DESC, rowid DESC LIMIT ?`,
              npc.id,
              b.other_id,
              RECENT_PER_PAIR,
            )
            .map((e) => ({
              at: e.at,
              delta: e.delta,
              value: e.value,
              kind: e.kind,
              turnId: e.turn_id,
              scores: parse<Record<string, number>>(e.scores),
              flags: parse<string[]>(e.flags),
              capped: e.capped === 1,
              reason: e.reason,
            }));
          return {
            playerId: b.other_id,
            name: b.name,
            value: b.value,
            highest,
            band: bandOf(b.value),
            cooled: cooledState({
              friendship: b.value,
              highest,
              lastLossAt: hist?.loss ?? null,
              now,
              conversationKey: '',
              name: '',
            }),
            recent,
            trust:
              sql.one<{ trust: number }>(
                'SELECT trust FROM deal_trust WHERE npc_id = ? AND player_id = ?',
                npc.id,
                b.other_id,
              )?.trust ?? 0,
          };
        }),
    })),
  };
}

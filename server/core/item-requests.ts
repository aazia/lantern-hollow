// What an NPC has asked a settler for (the only time an item can be offered to them), recorded so it survives a
// restart. One per NPC, settler and item: offered once, never again.
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export interface ItemRequest {
  npcId: string;
  item: string;
  qty: number;
}

export class ItemRequests {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  /** Asked for; asking again (or after it was given) changes nothing. */
  ask(npcId: string, playerId: string, item: string, qty: number): void {
    this.sql.run(
      `INSERT INTO item_requests (npc_id, player_id, item, qty, state, asked_at) VALUES (?, ?, ?, ?, 'open', ?)
       ON CONFLICT (npc_id, player_id, item) DO NOTHING`,
      npcId,
      playerId,
      item,
      qty,
      this.clock.now(),
    );
  }

  open(playerId: string): ItemRequest[] {
    return this.sql
      .all<{ npc_id: string; item: string; qty: number }>(
        "SELECT npc_id, item, qty FROM item_requests WHERE player_id = ? AND state = 'open' ORDER BY asked_at",
        playerId,
      )
      .map((r) => ({ npcId: r.npc_id, item: r.item, qty: r.qty }));
  }

  /** Given. Call inside the transaction that takes the item. */
  fulfil(npcId: string, playerId: string, item: string): void {
    this.sql.run(
      "UPDATE item_requests SET state = 'done' WHERE npc_id = ? AND player_id = ? AND item = ?",
      npcId,
      playerId,
      item,
    );
  }

  /** Whom they've given something asked for: "Take mushrooms together" is open with these. */
  givenTo(playerId: string): string[] {
    return this.sql
      .all<{ npc_id: string }>(
        "SELECT DISTINCT npc_id FROM item_requests WHERE player_id = ? AND state = 'done' ORDER BY npc_id",
        playerId,
      )
      .map((r) => r.npc_id);
  }
}

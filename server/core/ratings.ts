// Content ratings in storage (src/sim/rating.ts): which text columns each table rates from, and the start-up backfill
// for rows written before migration 27 (or by anything that forgot). Platform-free.
import { rateAll } from '../../src/sim/rating.ts';
import type { Sql } from '../sql.ts';

/** Every stored text a young player could meet, by table: the columns its rating is read from. */
export const RATED: Readonly<Record<string, readonly string[]>> = {
  episodes: ['summary', 'topics'],
  npc_memories: ['text'],
  npc_player_notes: ['notes'],
  npc_player_facts: ['text'],
  gossip: ['text'],
  forum_items: ['headline', 'body', 'ps'],
  npc_talks: ['reason'],
  lines: ['text'],
  npc_goals: ['text', 'why'],
  npc_plan: ['blocks'],
};

/** Rate unrated rows, a batch at a time, up to `max` per table. Returns how many were rated. */
export function rateBackfill(sql: Sql, max = 50_000): number {
  let n = 0;
  for (const [table, cols] of Object.entries(RATED)) {
    for (let done = 0; done < max;) {
      const rows = sql.all<Record<string, string | null> & { rid: number }>(
        `SELECT rowid AS rid, ${cols.join(', ')} FROM ${table} WHERE rating IS NULL LIMIT 500`,
      );
      if (!rows.length) break;
      sql.tx(() => {
        for (const r of rows)
          sql.run(`UPDATE ${table} SET rating = ? WHERE rowid = ?`, rateAll(...cols.map((c) => r[c])), r.rid);
      });
      done += rows.length;
      n += rows.length;
    }
  }
  return n;
}

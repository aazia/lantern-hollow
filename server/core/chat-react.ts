// NPCs reacting to settlers' public chat (multiplayer.md §12; rules src/sim/chat-react.ts; migration 37). The store:
// one row per decision asked for, which the limits read, and the line an approaching NPC will say when it arrives.
import { CHAT_REACT, type OverhearOutput, type PastReaction } from '../../src/sim/chat-react.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

export class ChatReactions {
  private n = 0;
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  /** The last hour's decisions, for the limits. */
  past(now = this.clock.now()): PastReaction[] {
    return this.sql
      .all<{ npc_id: string; at: number; x: number; z: number }>(
        'SELECT npc_id, at, x, z FROM chat_reactions WHERE at > ?',
        now - Math.max(3_600_000, CHAT_REACT.npcCooldownMs),
      )
      .map((r) => ({ npcId: r.npc_id, at: r.at, x: r.x, z: r.z }));
  }

  /** A decision is being asked for. Returns its id. */
  start(npcId: string, playerId: string, at: { x: number; z: number }): string {
    const now = this.clock.now();
    const id = `cr_${now.toString(36)}_${(this.n++).toString(36)}`;
    this.sql.run(
      'INSERT INTO chat_reactions (id, npc_id, player_id, at, x, z) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      npcId,
      playerId,
      now,
      at.x,
      at.z,
    );
    return id;
  }

  /** The NPC decided. An approach waits for its walk ('walking'); anything else is done. */
  decided(
    id: string,
    out: Pick<OverhearOutput, 'action' | 'juiciness'> & { line: string },
    walking: boolean,
  ): void {
    this.sql.run(
      'UPDATE chat_reactions SET action = ?, line = ?, juiciness = ?, status = ? WHERE id = ?',
      out.action,
      walking ? out.line : null,
      out.juiciness,
      walking ? 'walking' : 'done',
      id,
    );
  }

  /** The line this NPC is walking over to say to this settler, if it is. */
  approaching(npcId: string, playerId: string): string | null {
    return (
      this.sql.one<{ line: string | null }>(
        "SELECT line FROM chat_reactions WHERE npc_id = ? AND player_id = ? AND status = 'walking' ORDER BY at DESC",
        npcId,
        playerId,
      )?.line ?? null
    );
  }

  /** Said, or given up: the line is gone (nothing kept but that it happened). */
  done(npcId: string): void {
    this.sql.run(
      "UPDATE chat_reactions SET status = 'done', line = NULL WHERE npc_id = ? AND status != 'done'",
      npcId,
    );
  }

  /** Once a day: rows older than a day go (the limits look back an hour). */
  purge(): void {
    this.sql.run('DELETE FROM chat_reactions WHERE at < ?', this.clock.now() - 86_400_000);
  }
}

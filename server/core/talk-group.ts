// Group conversations (multiplayer.md §12): two or more settlers talking with one NPC together. The first one (the
// host) holds the NPC's conversation lease (npc_state.busy_with) exactly as in a one-to-one talk; the group is the
// npc_group rows, host included, and exists only while it has two or more people. With one left it's a one-to-one
// talk again and the rows are gone, so a one-to-one conversation never touches this table.
import type { Sql } from '../sql.ts';

export interface GroupMember {
  id: string;
  name: string;
  joinedAt: number;
  /** Set when this member's turn took the care path (§16.10): from then on they talk with the NPC alone. */
  privateSince: number | null;
}

export class TalkGroups {
  constructor(private readonly sql: Sql) {}

  /** Everyone in this NPC's group talk, longest-standing first; [] for a one-to-one talk or none. */
  members(npcId: string): GroupMember[] {
    return this.sql
      .all<{ player_id: string; name: string; joined_at: number; private_since: number | null }>(
        'SELECT player_id, name, joined_at, private_since FROM npc_group WHERE npc_id = ? ORDER BY joined_at, rowid',
        npcId,
      )
      .map((r) => ({ id: r.player_id, name: r.name, joinedAt: r.joined_at, privateSince: r.private_since }));
  }

  /** Add a joiner (and the host, if this starts the group). Call inside a transaction. */
  add(
    npcId: string,
    host: { id: string; name: string },
    joiner: { id: string; name: string },
    now: number,
  ): void {
    const ins = 'INSERT OR IGNORE INTO npc_group (npc_id, player_id, name, joined_at) VALUES (?, ?, ?, ?)';
    this.sql.run(ins, npcId, host.id, host.name, now);
    this.sql.run(ins, npcId, joiner.id, joiner.name, now);
  }

  /** Someone left. With one person left it's a one-to-one talk again: the rows go. Returns who's left (may be 1). */
  remove(npcId: string, playerId: string): GroupMember[] {
    this.sql.run('DELETE FROM npc_group WHERE npc_id = ? AND player_id = ?', npcId, playerId);
    const left = this.members(npcId);
    if (left.length < 2) this.clear(npcId);
    return left;
  }

  markPrivate(npcId: string, playerId: string, now: number): void {
    this.sql.run(
      'UPDATE npc_group SET private_since = COALESCE(private_since, ?) WHERE npc_id = ? AND player_id = ?',
      now,
      npcId,
      playerId,
    );
  }

  clear(npcId: string): void {
    this.sql.run('DELETE FROM npc_group WHERE npc_id = ?', npcId);
  }
}

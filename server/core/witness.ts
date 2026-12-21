// NPC witnesses (plan B5): who saw a mushroom's effect, and the line they owe the settler next time they meet.
import type { Clock } from '../../src/sim/clock.ts';
import type { Sight } from '../../src/sim/effects.ts';
import { WITNESS } from '../../src/sim/witness.ts';
import type { Sql } from '../sql.ts';

const HOUR = 3_600_000;

export class Witness {
  constructor(
    private readonly sql: Sql,
    private readonly clock: Clock,
  ) {}

  /** A use others could see: record it, and owe a line from each NPC that saw (not twice within the quiet time). */
  saw(
    ev: {
      id: string;
      playerId: string;
      effect: string;
      species: string;
      place: string | null;
      x: number;
      z: number;
    },
    npcs: readonly { npcId: string }[],
    sight: Sight,
  ): string[] {
    const now = this.clock.now();
    this.sql.run(
      'INSERT INTO effect_events (id, player_id, effect, species, at, place, x, z) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ev.id,
      ev.playerId,
      ev.effect,
      ev.species,
      now,
      ev.place,
      ev.x,
      ev.z,
    );
    const owed: string[] = [];
    for (const { npcId } of npcs) {
      const recent = this.sql.one(
        'SELECT 1 AS x FROM follow_ups WHERE npc_id = ? AND player_id = ? AND created > ?',
        npcId,
        ev.playerId,
        now - WITNESS.quietH * HOUR,
      );
      if (recent) continue;
      this.sql.run(
        'INSERT INTO follow_ups (id, event_id, npc_id, player_id, sight, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?)',
        `${ev.id}:${npcId}`,
        ev.id,
        npcId,
        ev.playerId,
        sight,
        now,
        now + WITNESS.lapseH * HOUR,
      );
      owed.push(npcId);
    }
    return owed;
  }

  /** The line this NPC owes this settler now, if any: the newest unsaid and unlapsed one. Marks it said. */
  due(npcId: string, playerId: string): Sight | undefined {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const row = this.sql.one<{ id: string; sight: Sight }>(
        'SELECT id, sight FROM follow_ups WHERE npc_id = ? AND player_id = ? AND done = 0 AND expires > ? ORDER BY created DESC LIMIT 1',
        npcId,
        playerId,
        now,
      );
      if (!row) return undefined;
      this.sql.run('UPDATE follow_ups SET done = 1 WHERE id = ?', row.id);
      return row.sight;
    });
  }
}

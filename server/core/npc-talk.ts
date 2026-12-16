// NPC–NPC talk on the server (living-npcs.md §14.6, LAUNCH-PLAN 7b). When the director picks a pair, the talk is
// sent line by line to the players close enough to overhear it. 7b-1: the lines come from the ambient bank
// (content/cast/ambient/), which changes nothing; the AI talk (7b-2) and its effects come next, with the bank as its
// fallback when the budget is tight.
import { AMBIENT, DIRECTOR } from '../../src/sim/config.ts';
import { pickAmbient } from '../../src/sim/ambient.ts';
import { hollowTime, type Clock } from '../../src/sim/clock.ts';
import type { Pos, TalkPick } from '../../src/sim/director.ts';
import { createRng } from '../../src/sim/rng.ts';
import type { Sql } from '../sql.ts';
import type { Outbox } from './net.ts';

export interface NpcTalkDeps {
  sql: Sql;
  clock: Clock;
  outbox: Outbox;
  /** Seeds the choice of exchange (its own stream per talk). */
  seed: string;
  log: (e: Record<string, unknown>) => void;
}

export interface Played {
  talkId: string;
  exchangeId: string;
  listeners: string[];
}

/** Players close enough to overhear a talk between NPCs at `a` and `b`; a confidence only up close. */
export function listeners(a: Pos, b: Pos, players: readonly Pos[], confidence = false): string[] {
  const r = confidence ? DIRECTOR.talk.confideM : DIRECTOR.talk.overhearM;
  return players
    .filter((p) => Math.hypot(p.x - a.x, p.z - a.z) <= r || Math.hypot(p.x - b.x, p.z - b.z) <= r)
    .map((p) => p.id);
}

export class NpcTalks {
  constructor(private readonly d: NpcTalkDeps) {}

  /**
   * Play a pre-written exchange for this pick to whoever can hear it. Nobody near: nothing is played (an ambient
   * exchange exists only to be overheard). Changes nothing but who has heard what.
   */
  playAmbient(pick: TalkPick, a: Pos, b: Pos, players: readonly Pos[]): Played | null {
    const now = this.d.clock.now();
    const window = AMBIENT.noRepeatDays * 86_400_000;
    this.d.sql.run('DELETE FROM ambient_heard WHERE at < ?', now - window);
    const who = listeners(a, b, players);
    if (who.length === 0) return null;
    const heard = new Map(
      this.d.sql
        .all<{ exchange_id: string; at: number }>(
          `SELECT exchange_id, MAX(at) AS at FROM ambient_heard WHERE player_id IN (${who.map(() => '?').join(', ')}) GROUP BY exchange_id`,
          ...who,
        )
        .map((r) => [r.exchange_id, r.at]),
    );
    const t = hollowTime(now);
    const rng = createRng(`${this.d.seed}:ambient:${now}`);
    const ex = pickAmbient(pick.a, pick.b, t.hour + t.minute / 60, heard, now, rng);
    if (!ex) {
      this.d.log({ ev: 'npc_talk_skipped', a: pick.a, b: pick.b, why: 'no fresh ambient exchange' });
      return null;
    }
    const talkId = `amb_${now.toString(36)}_${ex.id}`;
    for (const playerId of who) {
      ex.lines.forEach((l, i) =>
        this.d.outbox.unsequenced(playerId, {
          type: 'npcLine',
          talkId,
          npcId: l.by,
          toNpcId: l.by === pick.a ? pick.b : pick.a,
          text: l.text,
          i,
          n: ex.lines.length,
          gapMs: AMBIENT.gapMs,
          ambient: true,
        }),
      );
      this.d.sql.run(
        'INSERT INTO ambient_heard (player_id, exchange_id, at) VALUES (?, ?, ?) ON CONFLICT (player_id, exchange_id) DO UPDATE SET at = excluded.at',
        playerId,
        ex.id,
        now,
      );
    }
    this.d.log({ ev: 'npc_talk_ambient', a: pick.a, b: pick.b, exchange: ex.id, listeners: who.length });
    return { talkId, exchangeId: ex.id, listeners: who };
  }
}

// The director on the server (living-npcs.md §14.6): a thin adapter over the pure src/sim/director.ts. It keeps the
// log (director_log, 30 days), builds the context from who's around, and on each tick may pick an NPC–NPC talk.
// What a pick becomes is server/core/npc-talk.ts: for now (7b-1) a pre-written ambient exchange for the players near;
// AI talk comes in 7b-2.
import {
  allow,
  eveningPlan,
  forumPicks,
  pickTalk,
  quietNpcs,
  townHealth,
  type AllowExtra,
  type Allowed,
  type DirectorEvent,
  type DirectorState,
  type EventKind,
  type ForumCandidate,
  type Pos,
  type TalkPick,
} from '../../src/sim/director.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { DIRECTOR } from '../../src/sim/config.ts';
import { createRng } from '../../src/sim/rng.ts';
import type { Sql } from '../sql.ts';

const KEEP_MS = 30 * 86_400_000;

export interface DirectorDeps {
  sql: Sql;
  clock: Clock;
  /** Seeds the director's own random stream (per tick), so its choices never shift anyone else's. */
  seed: string;
  /** How `a` feels about `b`, NPC to NPC (−100…100). */
  bond: (a: string, b: string) => number;
  log: (e: Record<string, unknown>) => void;
}

export class TownDirector {
  constructor(private readonly d: DirectorDeps) {}

  /** The log of the last 30 days, and when each NPC last talked (with an NPC here, or with a player). */
  state(lastWithPlayers: Readonly<Record<string, number>> = {}): DirectorState {
    const since = this.d.clock.now() - KEEP_MS;
    const log = this.d.sql
      .all<{ kind: string; actors: string; at: number; near_players: number; keys: string | null }>(
        'SELECT kind, actors, at, near_players, keys FROM director_log WHERE at >= ? ORDER BY seq',
        since,
      )
      .map((r): DirectorEvent => ({
        kind: r.kind as EventKind,
        actors: JSON.parse(r.actors) as string[],
        at: r.at,
        nearPlayers: r.near_players === 1,
        ...(r.keys && { keys: JSON.parse(r.keys) as string[] }),
      }));
    const lastActive: Record<string, number> = { ...lastWithPlayers };
    for (const e of log)
      if (e.kind === 'npcTalk') for (const a of e.actors) lastActive[a] = Math.max(lastActive[a] ?? 0, e.at);
    return { log, lastActive };
  }

  logEvent(e: DirectorEvent): void {
    this.d.sql.run(
      'INSERT INTO director_log (kind, actors, at, near_players, keys) VALUES (?, ?, ?, ?, ?)',
      e.kind,
      JSON.stringify(e.actors),
      e.at,
      e.nearPlayers ? 1 : 0,
      e.keys ? JSON.stringify(e.keys) : null,
    );
  }

  /** For any planned event (7b, later features): may it happen now? */
  allow(kind: EventKind, actors: readonly string[], extra: AllowExtra = {}): Allowed {
    return allow(this.state(), kind, actors, this.d.clock.now(), extra);
  }

  /** What The Forum prints from these candidates. */
  forumPicks(candidates: readonly ForumCandidate[]): ForumCandidate[] {
    return forumPicks(this.state(), candidates);
  }

  /**
   * One tick: maybe pick a talk among the free NPCs. A pick is logged (so the caps see it) and returned; the caller
   * hands it to the npcTalk job once that exists. Runs inside the tick's transaction.
   */
  tick(
    npcs: readonly Pos[],
    players: readonly Pos[],
    lastWithPlayers: Readonly<Record<string, number>>,
    tickMs: number,
  ): TalkPick | null {
    const now = this.d.clock.now();
    this.d.sql.run('DELETE FROM director_log WHERE at < ?', now - KEEP_MS);
    const pick = pickTalk(
      this.state(lastWithPlayers),
      { now, npcs, players, bond: this.d.bond, tickMs, meetM: DIRECTOR.talk.meetM },
      createRng(`${this.d.seed}:director:${now}`),
    );
    if (!pick) return null;
    this.logEvent({ kind: 'npcTalk', actors: [pick.a, pick.b], at: now, nearPlayers: pick.nearPlayers });
    this.d.log({ ev: 'director_pick', ...pick });
    return pick;
  }

  /** For the admin view and the Well-keeper: recent picks, what tonight owes, who's quiet, runaway flags. */
  summary(ids: readonly string[], lastWithPlayers: Readonly<Record<string, number>> = {}) {
    const now = this.d.clock.now();
    const s = this.state(lastWithPlayers);
    const day = now - 86_400_000;
    return {
      talksToday: s.log.filter((e) => e.kind === 'npcTalk' && e.at >= day).map((e) => e.actors.join(' & ')),
      tonight: eveningPlan(s, now),
      quiet: quietNpcs(s, ids, now),
      ...townHealth(ids, this.d.bond),
    };
  }
}

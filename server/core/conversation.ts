// The NPC's conversation state (npcs.md §5.5g): who it's talking with, its paused route, the last time anyone
// spoke. Every write to npc_state's conversation columns goes through here, so the cached row stays true.
import { facing, resumed, routeTime, type RouteClock } from '../../src/sim/conversation.ts';
import type { Pose } from '../../src/sim/movement.ts';
import { routinePose, type Spot } from '../../src/sim/routine.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import type { Sql } from '../sql.ts';

export interface NpcRow {
  busy_with: string | null;
  busy_until: number;
  version: number;
  route_offset_ms: number;
  paused_at: number | null;
  last_activity: number;
  exchanges: number;
  plan_still: number;
  /** Silence nudges in this talk (src/sim/conversation.ts shouldNudge): how many, and when the last was. */
  nudges: number;
  last_nudge: number;
}

export class Conversation {
  private cache: NpcRow | undefined;

  constructor(
    private readonly sql: Sql,
    readonly npcId: string,
    /** The spots its routine walks between (cast file, nudged onto open ground) and the ways round trees between them
     *  (src/sim/paths.ts). */
    private _routes: { spots: readonly Spot[]; legs: readonly (readonly Spot[])[] },
    /** Called when the NPC stops or starts walking, so clients can be told straight away. */
    private readonly onRouteChange: () => void = () => {},
  ) {}

  get routes(): { spots: readonly Spot[]; legs: readonly (readonly Spot[])[] } {
    return this._routes;
  }

  /** New ways round (a tent went up or came down): the routine keeps its timing, only the paths change. */
  reroute(routes: { spots: readonly Spot[]; legs: readonly (readonly Spot[])[] }, notify = true): void {
    this._routes = routes;
    if (notify) this.onRouteChange();
  }

  row(): NpcRow {
    this.cache ??= this.sql.one<NpcRow>(
      'SELECT busy_with, busy_until, version, route_offset_ms, paused_at, last_activity, exchanges, plan_still, nudges, last_nudge FROM npc_state WHERE id = ?',
      this.npcId,
    );
    if (!this.cache) throw new Error(`no npc_state for ${this.npcId}`);
    return this.cache;
  }

  /** Talking with this player right now (lease held and not expired)? */
  with(now: number): string | null {
    const r = this.row();
    return r.busy_with && r.busy_until > now ? r.busy_with : null;
  }

  /**
   * Take (or renew) the conversation lease for this player and stop walking. Call inside a transaction.
   * Returns the new lease version, or 'busy' if it's talking with someone else.
   */
  take(playerId: string, now: number): number | 'busy' {
    const r = this.row();
    if (r.busy_with && r.busy_with !== playerId && r.busy_until > now) return 'busy';
    const version = r.version + 1;
    const fresh = r.busy_with !== playerId || r.busy_until <= now;
    if (fresh) this.sql.run('UPDATE npc_state SET nudges = 0, last_nudge = 0 WHERE id = ?', this.npcId);
    this.sql.run(
      `UPDATE npc_state SET busy_with = ?, busy_until = ?, version = ?, paused_at = COALESCE(paused_at, ?),
         last_activity = ?, exchanges = ? WHERE id = ?`,
      playerId,
      now + SIM_CONFIG.npc.conversationLeaseMs,
      version,
      now,
      now,
      fresh ? 0 : r.exchanges,
      this.npcId,
    );
    this.cache = undefined;
    if (r.paused_at === null) this.onRouteChange();
    return version;
  }

  /** Someone spoke (the player: exchange = true). Keeps the lease alive and resets the lull timer. */
  touch(playerId: string, now: number, exchange: boolean): void {
    this.sql.run(
      `UPDATE npc_state SET last_activity = ?, busy_until = ?, exchanges = exchanges + ? WHERE id = ? AND busy_with = ?`,
      now,
      now + SIM_CONFIG.npc.conversationLeaseMs,
      exchange ? 1 : 0,
      this.npcId,
      playerId,
    );
    this.cache = undefined;
  }

  /** A silence nudge was said. Doesn't touch last_activity: the idle goodbye still comes. */
  nudged(playerId: string, now: number): void {
    if (this.row().busy_with !== playerId) return;
    this.sql.run('UPDATE npc_state SET nudges = nudges + 1, last_nudge = ? WHERE id = ?', now, this.npcId);
    this.cache = undefined;
  }

  /** Group talk: the host left, the longest-standing member holds the conversation now (same pause, new lease). */
  handOff(from: string, to: string, now: number): boolean {
    const r = this.row();
    if (r.busy_with !== from) return false;
    this.sql.run(
      'UPDATE npc_state SET busy_with = ?, busy_until = ?, version = ? WHERE id = ?',
      to,
      now + SIM_CONFIG.npc.conversationLeaseMs,
      r.version + 1,
      this.npcId,
    );
    this.cache = undefined;
    return true;
  }

  /** End the conversation and pick the route up where it left off (unless its plan has it staying put). */
  end(playerId: string, now: number): boolean {
    const r = this.row();
    if (r.busy_with !== playerId) return false;
    if (r.plan_still === 1) {
      this.sql.run(
        'UPDATE npc_state SET busy_with = NULL, busy_until = 0, exchanges = 0 WHERE id = ?',
        this.npcId,
      );
      this.cache = undefined;
    } else this.resume(now);
    return true;
  }

  /** The plan says stay put (sitting, resting, writing) or walk. Talking keeps it still either way. */
  hold(still: boolean, now: number): void {
    const r = this.row();
    if ((r.plan_still === 1) === still) return;
    this.sql.run('UPDATE npc_state SET plan_still = ? WHERE id = ?', still ? 1 : 0, this.npcId);
    this.cache = undefined;
    if (still && r.paused_at === null) {
      this.sql.run('UPDATE npc_state SET paused_at = ? WHERE id = ?', now, this.npcId);
      this.cache = undefined;
      this.onRouteChange();
    } else if (!still && r.paused_at !== null && !(r.busy_with && r.busy_until > now)) this.resume(now);
  }

  /** Stop the route where it is (an errand: src/sim/errand.ts). True if it was walking. */
  pauseRoute(now: number): boolean {
    if (this.row().paused_at !== null) return false;
    this.sql.run('UPDATE npc_state SET paused_at = ? WHERE id = ?', now, this.npcId);
    this.cache = undefined;
    return true;
  }

  /** Walking again (also repairs a pause nobody holds, e.g. after a crash). */
  resume(now: number): void {
    const r = this.row();
    const route = resumed(now, { offsetMs: r.route_offset_ms, pausedAt: r.paused_at });
    this.sql.run(
      `UPDATE npc_state SET busy_with = NULL, busy_until = 0, exchanges = 0, paused_at = NULL, route_offset_ms = ?
         WHERE id = ?`,
      route.offsetMs,
      this.npcId,
    );
    this.cache = undefined;
    this.onRouteChange();
  }

  route(): RouteClock {
    const r = this.row();
    return { offsetMs: r.route_offset_ms, pausedAt: r.paused_at };
  }

  /** Where the NPC is now; while talking it stands still and faces the player. */
  pose(now: number, partner?: { x: number; z: number }): Pose {
    const route = this.route();
    const p = routinePose(this._routes.spots, routeTime(now, route), this._routes.legs);
    return route.pausedAt !== null && partner ? { ...p, rotY: facing(p, partner) } : p;
  }
}

// The town project's events, run by code (docs/design/specs/town-project-v1.md; rules in src/sim/town-events.ts).
// No AI here: the people layer (Lune's proposal, the song, the steward, the Forum write-up) comes later. On each
// tick: plan the next event once Lune is in town, gather the NPCs when an evening starts, note which players are
// there, and when the last evening ends say how it went: memories for the NPCs, keepsakes for the players who came.
import type { ServerMessage, ServerPayload } from '../../shared/messages.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { XZ } from '../../src/core/collide.ts';
import { TOWN_EVENTS } from '../../src/sim/config.ts';
import type { Rng } from '../../src/sim/rng.ts';
import {
  atLocal,
  eventDate,
  mentionLine,
  nextKind,
  outcome,
  planSessions,
  ringSpots,
  seasonOf,
  type Session,
  type TownEventsFile,
  type TownEventState,
  whenPhrase,
} from '../../src/sim/town-events.ts';
import type { Sql } from '../sql.ts';

type View = Extract<ServerMessage, { type: 'townEvents' }>['events'][number];

interface Row {
  id: string;
  kind: string;
  season: string;
  place: string;
  sessions: string;
  session: number;
  state: TownEventState;
  gathered: string;
  created_at: number;
  ended_at: number | null;
}

export interface TownEventsDeps {
  sql: Sql;
  clock: Clock;
  rng: Rng;
  file: TownEventsFile;
  place(id: string): (XZ & { name: string }) | undefined;
  /** The NPCs living in town now. */
  residents(): string[];
  /** Free to come: not talking, not at a bedside, not on an errand. */
  npcFree(npcId: string): boolean;
  sendNpc(npcId: string, seat: XZ, face: XZ): void;
  /** Still on the errand we sent it on (standing at `seat`)? */
  npcAt(npcId: string, seat: XZ): boolean;
  releaseNpc(npcId: string): void;
  /** Players online and alive within `r` of a point. */
  playersNear(at: XZ, r: number): { id: string; name: string }[];
  playerName(playerId: string): string;
  npcName(npcId: string): string;
  give(playerId: string, item: string): void;
  /** An NPC's memory of the gathering, naming who came (an episode with them; no AI). */
  rememberGathering(
    npcIds: readonly string[],
    players: readonly { id: string; name: string }[],
    summary: string,
  ): void;
  /** A private thought (Lune, quietly hurt, when it fizzles). */
  thought(npcId: string, text: string, importance: number): void;
  directorLog(actors: readonly string[], at: number): void;
  broadcast(m: Extract<ServerPayload, { type: 'townEvents' }>): void;
  log(e: Record<string, unknown>): void;
}

const ACTIVE = "state IN ('announced', 'happening')";

export class TownEvents {
  constructor(private readonly d: TownEventsDeps) {}

  private active(): Row | undefined {
    return this.d.sql.one<Row>(`SELECT * FROM town_events WHERE ${ACTIVE} ORDER BY created_at LIMIT 1`);
  }

  private sessions(r: Row): Session[] {
    return JSON.parse(r.sessions) as Session[];
  }

  /** The chain starts once its NPC lives in town (Azia: nothing before Lune arrives). */
  started(): boolean {
    return this.d.residents().includes(TOWN_EVENTS.startsWith);
  }

  tick(now: number): void {
    let r = this.active();
    let changed = false;
    if (!r) {
      if (!this.started()) return;
      const planned = this.plan(now);
      if (!planned) return;
      r = planned;
      changed = true;
    }
    const s = this.sessions(r)[r.session];
    if (!s) return;
    if (r.state === 'announced' && now >= s.startsAt) {
      this.gather(r, now);
      r = this.active() ?? r;
      changed = true;
    }
    if (r.state === 'happening') {
      this.notePresent(r, now);
      if (now >= s.endsAt) {
        this.endSession(r, now);
        changed = true;
      }
    }
    if (changed) this.d.broadcast({ type: 'townEvents', events: this.view() });
  }

  private plan(now: number): Row | undefined {
    const last = this.d.sql.one<{ kind: string; ended_at: number }>(
      `SELECT kind, ended_at FROM town_events WHERE NOT ${ACTIVE} ORDER BY created_at DESC LIMIT 1`,
    );
    // A kind whose place isn't on the map yet (the swim, until the wading beach) is passed over this round.
    const kind = nextKind(this.d.file, last?.kind ?? null, (p) => !!this.d.place(p));
    const k = kind === null ? undefined : this.d.file.kinds[kind];
    if (!kind || !k) return undefined;
    const sessions = planSessions(k, last?.ended_at ?? null, now, this.d.rng);
    const id = `ev_${now.toString(36)}${this.d.rng.int(2 ** 20).toString(36)}`;
    const season = seasonOf(sessions[0]?.startsAt ?? now);
    this.d.sql.run(
      `INSERT INTO town_events (id, kind, season, place, sessions, session, state, created_at)
       VALUES (?, ?, ?, ?, ?, 0, 'announced', ?)`,
      id,
      kind,
      season,
      k.place,
      JSON.stringify(sessions),
      now,
    );
    this.d.log({ ev: 'town_event', id, kind, step: 'announced', startsAt: sessions[0]?.startsAt });
    return this.active() as Row;
  }

  /** An evening begins: the free NPCs come and stand round the place (their routines wait, as for chess). */
  private gather(r: Row, now: number): void {
    const at = this.d.place(r.place);
    const free = this.d.residents().filter((id) => this.d.npcFree(id));
    const gathered: { id: string; x: number; z: number }[] = [];
    if (at) {
      const spots = ringSpots(at, free.length);
      free.forEach((id, i) => {
        const seat = spots[i] as XZ;
        this.d.sendNpc(id, seat, at);
        gathered.push({ id, x: seat.x, z: seat.z });
      });
    }
    this.d.sql.run(
      "UPDATE town_events SET state = 'happening', gathered = ? WHERE id = ?",
      JSON.stringify(gathered),
      r.id,
    );
    if (r.session === 0)
      this.d.directorLog(
        gathered.map((g) => g.id),
        now,
      );
    this.d.log({ ev: 'town_event', id: r.id, kind: r.kind, step: 'happening', session: r.session + 1 });
  }

  private notePresent(r: Row, now: number): void {
    const at = this.d.place(r.place);
    if (!at) return;
    for (const p of this.d.playersNear(at, TOWN_EVENTS.presentM))
      this.d.sql.run(
        `INSERT INTO town_event_seen (event_id, session, player_id, first_at, last_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (event_id, session, player_id) DO UPDATE SET last_at = excluded.last_at`,
        r.id,
        r.session,
        p.id,
        now,
        now,
      );
  }

  /** An evening ends: the NPCs go back to their day; the next evening, or the end of the event. */
  private endSession(r: Row, now: number): void {
    for (const g of JSON.parse(r.gathered) as { id: string; x: number; z: number }[])
      if (this.d.npcAt(g.id, g)) this.d.releaseNpc(g.id);
    const more = r.session + 1 < this.sessions(r).length;
    if (more) {
      this.d.sql.run("UPDATE town_events SET state = 'announced', session = session + 1 WHERE id = ?", r.id);
      this.d.log({ ev: 'town_event', id: r.id, kind: r.kind, step: 'evening_over', session: r.session + 1 });
      return;
    }
    this.finish(r, now);
  }

  private finish(r: Row, now: number): void {
    const k = this.d.file.kinds[r.kind];
    const place = this.d.place(r.place);
    const per = this.sessions(r).map(
      (_, i) =>
        this.d.sql.one<{ n: number }>(
          'SELECT COUNT(*) AS n FROM town_event_seen WHERE event_id = ? AND session = ?',
          r.id,
          i,
        )?.n ?? 0,
    );
    const result = outcome(per);
    const came = this.d.sql
      .all<{ player_id: string }>(
        'SELECT DISTINCT player_id FROM town_event_seen WHERE event_id = ? ORDER BY player_id',
        r.id,
      )
      .map((x) => ({ id: x.player_id, name: this.d.playerName(x.player_id) }));
    const npcs = [
      ...new Set(
        this.d.sql
          .all<{ gathered: string }>('SELECT gathered FROM town_events WHERE id = ?', r.id)
          .flatMap((x) => (JSON.parse(x.gathered) as { id: string }[]).map((g) => g.id)),
      ),
    ];
    const what = `The ${k?.name ?? r.kind}${place ? ` at ${place.name.replace(/^The /, 'the ')}` : ''}`;
    if (result === 'done') {
      const names = joinNames(came.map((c) => c.name));
      this.d.rememberGathering(npcs, came, `${what} on ${eventDate(now)}: ${names} came.`);
      if (k) for (const c of came) this.d.give(c.id, k.keepsake);
    } else {
      this.d.rememberGathering(
        npcs,
        came,
        `${what} on ${eventDate(now)}: hardly anyone came, so it was just us.`,
      );
      if (this.d.residents().includes(TOWN_EVENTS.startsWith))
        this.d.thought(
          TOWN_EVENTS.startsWith,
          `Hardly anyone came to the ${k?.name ?? r.kind}. I minded more than I'd say. I'll try again.`,
          6,
        );
    }
    this.d.sql.run('UPDATE town_events SET state = ?, ended_at = ? WHERE id = ?', result, now, r.id);
    this.d.log({ ev: 'town_event', id: r.id, kind: r.kind, step: result, players: came.length, per });
  }

  /** What clients get: the event coming up or under way, and the last three that ended. */
  view(): View[] {
    const rows = this.d.sql.all<Row>(
      `SELECT * FROM (SELECT * FROM town_events WHERE ${ACTIVE}
         UNION ALL SELECT * FROM (SELECT * FROM town_events WHERE NOT ${ACTIVE} ORDER BY created_at DESC LIMIT 3))
       ORDER BY created_at`,
    );
    return rows.flatMap((r) => {
      const ss = this.sessions(r);
      const i = Math.min(r.session, ss.length - 1);
      const s = ss[i];
      const at = this.d.place(r.place);
      const k = this.d.file.kinds[r.kind];
      if (!s || !at) return [];
      return [
        {
          id: r.id,
          kind: r.kind,
          name: k?.name ?? r.kind,
          placeId: r.place,
          x: at.x,
          z: at.z,
          session: i + 1,
          of: ss.length,
          setupAt: Math.min(s.startsAt, atLocal(s.startsAt, TOWN_EVENTS.setupHour)),
          startsAt: s.startsAt,
          endsAt: s.endsAt,
          state: r.state,
        },
      ];
    });
  }

  /** The line an NPC's turn carries while an event is coming up or under way (no player data in it). */
  mention(now: number): string | undefined {
    const r = this.active();
    if (!r) return undefined;
    const s = this.sessions(r)[r.session];
    const at = this.d.place(r.place);
    const k = this.d.file.kinds[r.kind];
    if (!s || !at || !k) return undefined;
    const placeName = at.name.replace(/^The /, 'the ');
    if (r.state === 'happening') return mentionLine(k.name, placeName, 'right now');
    return mentionLine(k.name, placeName, whenPhrase(s.startsAt, now));
  }
}

/** "Kip", "Kip and Mo", "Kip, Mo and Ana". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? 'nobody';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

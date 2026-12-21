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
import type { EventLinesFile, EventSharedFile } from '../../shared/cast.ts';
import { cleanName } from '../../src/sim/npcTurn.ts';
import type { PrintItem } from '../../src/sim/forum.ts';
import {
  type EventLine,
  fillSlots,
  gatheringLines,
  listNames,
  ownMention,
  type Phase,
  splitPiece,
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
  /** This evening: 0 nothing said yet, 1 arrive lines said, 2 the beat said. */
  phase: number;
  /** The reading circle's passage ({text}). */
  text: string | null;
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
  /** Where the NPCs who come stand at a place (content/world/event-sets.json `stands`), if it lists any. */
  stands?(placeId: string): readonly XZ[];
  /** The nearest open ground a body fits on, against the live solids (tents and all), or null. */
  open?(at: XZ): XZ | null;
  /** Still on the errand we sent it on (standing at `seat`)? */
  npcAt(npcId: string, seat: XZ): boolean;
  releaseNpc(npcId: string): void;
  /** Players online and alive within `r` of a point. */
  playersNear(at: XZ, r: number): { id: string; name: string }[];
  playerName(playerId: string): string;
  npcName(npcId: string): string;
  /** Hand a keepsake over, with its words (characters' keepsake line, the date filled). */
  give(playerId: string, item: string, note?: string): void;
  /** Characters' words per kind, and the shared ones (content/cast/events/). Without them, the code-made lines. */
  lines: ReadonlyMap<string, EventLinesFile>;
  shared?: EventSharedFile;
  /** Lines said at the place, as overhearable bubbles to the players there. */
  say(at: XZ, talkId: string, lines: readonly EventLine[]): void;
  /** An NPC's memory of the gathering, naming who came (an episode with them; no AI). */
  rememberGathering(
    npcIds: readonly string[],
    players: readonly { id: string; name: string }[],
    summary: string,
  ): void;
  /** A private memory: a thought, or a reflection (Lune, quietly hurt, when it fizzles: never said aloud). */
  remember(npcId: string, kind: 'thought' | 'reflection', text: string, importance: number): void;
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
      if (r.phase < 1 && now >= s.startsAt + TOWN_EVENTS.arriveAfterMs && now < s.endsAt)
        this.speak(r, 'arrive', 1);
      if (r.phase < 2 && now >= (s.startsAt + s.endsAt) / 2 && now < s.endsAt) this.speak(r, 'beat', 2);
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
    const texts = this.d.lines.get(kind)?.texts;
    const text = texts?.length ? this.d.rng.pick(texts) : null;
    this.d.sql.run(
      `INSERT INTO town_events (id, kind, season, place, sessions, session, state, text, created_at)
       VALUES (?, ?, ?, ?, ?, 0, 'announced', ?, ?)`,
      id,
      kind,
      season,
      k.place,
      JSON.stringify(sessions),
      text,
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
      // the place's own stands, then (more NPCs than stands, or none) the ring; each moved to open ground, so a tent
      // pitched since can't put one inside it
      const stands = this.d.stands?.(r.place) ?? [];
      const ring = ringSpots(at, free.length);
      free.forEach((id, i) => {
        const want = (stands[i] ?? ring[i]) as XZ;
        const seat = this.d.open?.(want) ?? want;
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

  /** Who came this evening so far: the NPCs gathered, and the players there now (names cleaned for NPC text). */
  private present(r: Row): { npcs: string[]; players: string[]; at?: XZ } {
    const at = this.d.place(r.place);
    const inTown = new Set(this.d.residents());
    const npcs = (JSON.parse(r.gathered) as { id: string }[]).map((g) => g.id).filter((id) => inTown.has(id));
    const players = at ? this.d.playersNear(at, TOWN_EVENTS.presentM).map((p) => cleanName(p.name)) : [];
    return { npcs, players, ...(at && { at }) };
  }

  /** The NPCs there say characters' line for this moment of the evening. */
  private speak(r: Row, phase: Phase, next: number): void {
    const f = this.d.lines.get(r.kind);
    const p = this.present(r);
    if (f && p.at) {
      const lines = gatheringLines(f, phase, p.npcs, {
        evening: r.session,
        of: this.sessions(r).length,
        players: p.players,
        ...(r.text !== null && { text: r.text }),
      });
      if (lines.length) this.d.say(p.at, `${r.id}:${r.session}:${phase}`, lines);
    }
    this.d.sql.run('UPDATE town_events SET phase = ? WHERE id = ?', next, r.id);
  }

  /** An evening ends: the NPCs go back to their day; the next evening, or the end of the event. */
  private endSession(r: Row, now: number): void {
    // Their leave lines; on an evening too few came to, the "just us" lines instead (nobody is shamed).
    const seen =
      this.d.sql.one<{ n: number }>(
        'SELECT COUNT(*) AS n FROM town_event_seen WHERE event_id = ? AND session = ?',
        r.id,
        r.session,
      )?.n ?? 0;
    const p = this.present(r);
    const among = this.d.shared?.fizzle.among;
    const k = this.d.file.kinds[r.kind];
    if (p.at && seen < TOWN_EVENTS.minPlayers && among) {
      const first = p.npcs[0] ?? '';
      const lines = p.npcs.flatMap((npc) => {
        const l = among[npc];
        return l
          ? [
              {
                npcId: npc,
                toNpcId: npc === first ? (p.npcs[1] ?? npc) : first,
                text: fillSlots(l, { event: k?.name ?? r.kind }),
              },
            ]
          : [];
      });
      if (lines.length) this.d.say(p.at, `${r.id}:${r.session}:among`, lines);
    } else this.speak(r, 'leave', 3);
    for (const g of JSON.parse(r.gathered) as { id: string; x: number; z: number }[])
      if (this.d.npcAt(g.id, g)) this.d.releaseNpc(g.id);
    const more = r.session + 1 < this.sessions(r).length;
    if (more) {
      this.d.sql.run(
        "UPDATE town_events SET state = 'announced', session = session + 1, phase = 0 WHERE id = ?",
        r.id,
      );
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
      .map((x) => ({ id: x.player_id, name: cleanName(this.d.playerName(x.player_id)) }));
    const npcs = [
      ...new Set(
        this.d.sql
          .all<{ gathered: string }>('SELECT gathered FROM town_events WHERE id = ?', r.id)
          .flatMap((x) => (JSON.parse(x.gathered) as { id: string }[]).map((g) => g.id)),
      ),
    ];
    const what = `The ${k?.name ?? r.kind}${place ? ` at ${place.name.replace(/^The /, 'the ')}` : ''}`;
    const event = k?.name ?? r.kind;
    const f = this.d.lines.get(r.kind);
    if (result === 'done') {
      const names = joinNames(came.map((c) => c.name));
      this.d.rememberGathering(npcs, came, `${what} on ${eventDate(now)}: ${names} came.`);
      // Each NPC who came keeps characters' note naming who came.
      const mem = this.d.shared?.memories;
      const inTown = new Set(this.d.residents());
      if (mem)
        for (const npc of npcs) {
          const l = mem[npc];
          if (l && inTown.has(npc))
            this.d.remember(
              npc,
              'thought',
              fillSlots(l, { names: listNames(came.map((c) => c.name)), event }),
              5,
            );
        }
      const note = f ? fillSlots(f.keepsake, { date: eventDate(now) }) : undefined;
      if (k) for (const c of came) this.d.give(c.id, k.keepsake, note);
    } else {
      this.d.rememberGathering(
        npcs,
        came,
        `${what} on ${eventDate(now)}: hardly anyone came, so it was just us.`,
      );
      // Lune minds, privately: a thought and a memory, never a bubble (PM).
      const lune = TOWN_EVENTS.startsWith;
      const fz = this.d.shared?.fizzle;
      if (this.d.residents().includes(lune)) {
        if (fz) {
          this.d.remember(lune, 'thought', fillSlots(this.d.rng.pick(fz.hurt), { event }), 6);
          this.d.remember(lune, 'reflection', fillSlots(fz.memory, { event }), 6);
        } else
          this.d.remember(
            lune,
            'thought',
            `Hardly anyone came to the ${event}. I minded more than I'd say. I'll try again.`,
            6,
          );
      }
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

  /**
   * For that night's Forum: characters' piece for each event that ended since `since`, printed as written (Bernardo's
   * voice; {names} the players who came, cleaned; the fizzled piece names nobody).
   */
  forumPieces(since: number): PrintItem[] {
    const rows = this.d.sql.all<Row>(
      "SELECT * FROM town_events WHERE state IN ('done', 'fizzled') AND ended_at > ? ORDER BY ended_at",
      since,
    );
    return rows.flatMap((r) => {
      const f = this.d.lines.get(r.kind);
      if (!f || r.ended_at === null) return [];
      const event = this.d.file.kinds[r.kind]?.name ?? r.kind;
      const names = this.d.sql
        .all<{ player_id: string }>(
          'SELECT DISTINCT player_id FROM town_event_seen WHERE event_id = ? ORDER BY player_id',
          r.id,
        )
        .map((x) => cleanName(this.d.playerName(x.player_id)));
      const piece =
        r.state === 'done'
          ? fillSlots(f.forum.done, { names: listNames(names), date: eventDate(r.ended_at) })
          : fillSlots(f.forum.fizzled, { EVENT: event.toUpperCase(), event, date: eventDate(r.ended_at) });
      return [
        {
          kind: 'notable' as const,
          ...splitPiece(piece),
          byline: 'B.S.',
          names: [TOWN_EVENTS.startsWith],
          sources: [],
        },
      ];
    });
  }

  /** The line an NPC's turn carries while an event is coming up or under way (no player data in it): its own words
   *  about it (characters' mention) when it has some, else the code-made line. */
  mention(now: number, npcId?: string): string | undefined {
    const r = this.active();
    if (!r) return undefined;
    const s = this.sessions(r)[r.session];
    const at = this.d.place(r.place);
    const k = this.d.file.kinds[r.kind];
    if (!s || !at || !k) return undefined;
    const placeName = at.name.replace(/^The /, 'the ');
    const f = this.d.lines.get(r.kind);
    const own =
      f && npcId
        ? ownMention(f, npcId, {
            when: r.state === 'happening' ? 'tonight' : whenPhrase(s.startsAt, now),
            place: placeName,
            ...(r.text !== null && { text: r.text }),
          })
        : undefined;
    if (own)
      return `Coming up in the hollow, as you'd put it: "${own}" Mention it only if it fits; don't push it.`;
    if (r.state === 'happening') return mentionLine(k.name, placeName, 'right now');
    return mentionLine(k.name, placeName, whenPhrase(s.startsAt, now));
  }
}

/** "Kip", "Kip and Mo", "Kip, Mo and Ana". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? 'nobody';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

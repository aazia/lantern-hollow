// Proximity voice, the server's side (plan A1): who has joined voice, who may hear whom, and the calls to the media
// server that make it so. The browser asks us for everything (never the media server directly), so a settler can only
// ever pull the voices of people we say are in earshot, and we close any they've walked away from. Nothing here hears
// audio, and nothing is recorded: the log is who joined, who started and stopped talking, and who was in earshot.
import type { ServerPayload } from '../../shared/messages.ts';
import type { Clock } from '../../src/sim/clock.ts';
import { audibleSets, VOICE } from '../../src/sim/voice.ts';
import type { Sql } from '../sql.ts';
import { SfuError, type IceServer, type Sfu } from './voice-sfu.ts';

export type VoiceResult<T> = ({ ok: true } & T) | { ok: false; status: number; reason: string };
const no = (status: number, reason: string): { ok: false; status: number; reason: string } => ({
  ok: false,
  status,
  reason,
});

type Member = {
  pub: string;
  sub: string;
  /** Published its track (the browser has sent its offer and we have the answer). */
  published: boolean;
  /** speaker -> the mid it arrives on in this member's receiving session. */
  pulled: Map<string, string>;
  talking: boolean;
};

export interface VoiceDeps {
  sql: Sql;
  clock: Clock;
  /** Null: voice is off (no secrets, or the VOICE var isn't "on"). */
  sfu: Sfu | null;
  poseOf(playerId: string): { x: number; z: number } | undefined;
  /** Alive, in the world, not a ghost. */
  canVoice(playerId: string): boolean;
  send(playerId: string, m: ServerPayload): void;
}

export class VoiceHub {
  private readonly members = new Map<string, Member>();
  private hear = new Map<string, Set<string>>();
  private readonly chains = new Map<string, Promise<unknown>>();
  private lastPurge = 0;

  constructor(private readonly d: VoiceDeps) {}

  get on(): boolean {
    return this.d.sfu !== null;
  }

  /** One call at a time per settler: the media server rejects overlapping changes to one session. */
  private serial<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.chains.get(id) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.chains.set(
      id,
      next.catch(() => undefined),
    );
    return next;
  }

  private log(playerId: string, kind: string, detail?: unknown): void {
    this.d.sql.run(
      'INSERT INTO voice_log (at, player_id, kind, detail) VALUES (?, ?, ?, ?)',
      this.d.clock.now(),
      playerId,
      kind,
      detail === undefined ? null : JSON.stringify(detail),
    );
  }

  banned(playerId: string): boolean {
    const row = this.d.sql.one<{ until: number | null }>(
      'SELECT until FROM voice_bans WHERE player_id = ?',
      playerId,
    );
    return !!row && (row.until === null || row.until > this.d.clock.now());
  }

  private blocked = (a: string, b: string): boolean =>
    !!this.d.sql.one(
      'SELECT 1 AS x FROM voice_blocks WHERE (player_id = ? AND blocked_id = ?) OR (player_id = ? AND blocked_id = ?)',
      a,
      b,
      b,
      a,
    );

  /** Join voice: a publishing session and a receiving one, and relay credentials. Replaces an earlier join. */
  start(
    id: string,
  ): Promise<VoiceResult<{ pubSessionId: string; subSessionId: string; iceServers: IceServer[] }>> {
    return this.serial(id, async () => {
      const sfu = this.d.sfu;
      if (!sfu) return no(404, 'voice is off');
      if (this.banned(id)) return no(403, 'voice is closed to you');
      if (!this.d.canVoice(id)) return no(403, 'not now');
      await this.drop(id);
      try {
        const [pub, sub, iceServers] = await Promise.all([
          sfu.newSession(),
          sfu.newSession(),
          sfu.iceServers(),
        ]);
        this.members.set(id, {
          pub: pub.sessionId,
          sub: sub.sessionId,
          published: false,
          pulled: new Map(),
          talking: false,
        });
        return { ok: true as const, pubSessionId: pub.sessionId, subSessionId: sub.sessionId, iceServers };
      } catch (e) {
        return this.fail(e);
      }
    });
  }

  /** The browser's offer with its one microphone track; we name the track, never the browser. */
  publish(id: string, offerSdp: string, mid: string): Promise<VoiceResult<{ answer: string }>> {
    return this.serial(id, async () => {
      const m = this.members.get(id);
      if (!this.d.sfu || !m) return no(409, 'start voice first');
      if (m.published) return no(409, 'already publishing');
      if (this.banned(id) || !this.d.canVoice(id)) return no(403, 'not now');
      try {
        const r = await this.d.sfu.push(m.pub, offerSdp, mid, VOICE.trackName);
        m.published = true;
        this.log(id, 'join');
        return { ok: true as const, answer: r.answer };
      } catch (e) {
        return this.fail(e);
      }
    });
  }

  /** Pull these speakers' voices, but only those we say are in earshot right now. */
  pull(
    id: string,
    speakers: readonly string[],
  ): Promise<
    VoiceResult<{ offer?: string; tracks: { speaker: string; mid: string }[]; renegotiate: boolean }>
  > {
    return this.serial(id, async () => {
      const m = this.members.get(id);
      if (!this.d.sfu || !m) return no(409, 'start voice first');
      const allowed = this.hear.get(id) ?? new Set<string>();
      const want = [...new Set(speakers)].filter((s) => !m.pulled.has(s));
      for (const s of want) {
        const them = this.members.get(s);
        if (!allowed.has(s) || !them?.published) return no(403, 'not within earshot');
      }
      if (!want.length) return { ok: true as const, tracks: [], renegotiate: false };
      try {
        const r = await this.d.sfu.pull(
          m.sub,
          want.map((s) => ({
            speakerSession: (this.members.get(s) as Member).pub,
            trackName: VOICE.trackName,
          })),
        );
        const tracks: { speaker: string; mid: string }[] = [];
        r.tracks.forEach((t, i) => {
          const speaker = want[i];
          if (speaker && 'mid' in t) {
            m.pulled.set(speaker, t.mid);
            tracks.push({ speaker, mid: t.mid });
          }
        });
        return {
          ok: true as const,
          ...(r.offer && { offer: r.offer }),
          tracks,
          renegotiate: r.requiresImmediateRenegotiation,
        };
      } catch (e) {
        return this.fail(e);
      }
    });
  }

  /** The browser's answer to the media server's offer (`which`: its receiving session or its publishing one). */
  renegotiate(id: string, which: 'pub' | 'sub', answerSdp: string): Promise<VoiceResult<object>> {
    return this.serial(id, async () => {
      const m = this.members.get(id);
      if (!this.d.sfu || !m) return no(409, 'start voice first');
      try {
        await this.d.sfu.renegotiate(which === 'pub' ? m.pub : m.sub, answerSdp);
        return { ok: true as const };
      } catch (e) {
        return this.fail(e);
      }
    });
  }

  /** Leave voice (or lose the connection): everything closed, the others told they can stop hearing you. */
  leave(id: string): Promise<VoiceResult<object>> {
    return this.serial(id, async () => {
      await this.drop(id);
      return { ok: true as const };
    });
  }

  private async drop(id: string): Promise<void> {
    const m = this.members.get(id);
    if (!m) return;
    this.members.delete(id);
    this.hear.delete(id);
    if (m.published) this.log(id, 'leave');
    if (m.talking) this.log(id, 'stop');
    // Others who were hearing them: stop (their receiving mids close below on the next tick, or now)
    for (const [other, om] of this.members) {
      const mid = om.pulled.get(id);
      if (mid === undefined) continue;
      om.pulled.delete(id);
      await this.d.sfu?.close(om.sub, [mid]).catch(() => undefined);
      this.d.send(other, { type: 'voiceTalking', playerId: id, talking: false });
    }
    // Their own sessions are not closed one by one: the media server ends a session when its connection ends, and the
    // browser closes it on leave. We only stop routing to it.
    this.hear.forEach((set) => set.delete(id));
  }

  /** Push to talk: tells the people who hear them (a speaking ring), and notes it for reports. */
  talk(id: string, talking: boolean): void {
    const m = this.members.get(id);
    if (!m?.published || m.talking === talking) return;
    if (talking && (this.banned(id) || !this.d.canVoice(id))) return;
    m.talking = talking;
    const listeners = [...this.members.keys()].filter((o) => this.hear.get(o)?.has(id));
    if (talking) this.log(id, 'talk', { heard: listeners });
    else this.log(id, 'stop');
    for (const o of listeners) this.d.send(o, { type: 'voiceTalking', playerId: id, talking });
  }

  /** Every second: recompute who hears whom, tell each listener the set, close what they have walked away from. */
  async tick(): Promise<void> {
    const now = this.d.clock.now();
    const people: { id: string; x: number; z: number }[] = [];
    for (const [id, m] of this.members) {
      const at = this.d.poseOf(id);
      if (m.published && at) people.push({ id, ...at });
    }
    const next = audibleSets(
      people,
      this.hear,
      this.blocked,
      (id) => this.d.canVoice(id) && !this.banned(id),
    );
    for (const [id, set] of next) {
      const before = this.hear.get(id);
      const same = before && before.size === set.size && [...set].every((s) => before.has(s));
      this.hear.set(id, set);
      if (!same) this.d.send(id, { type: 'voice', hear: [...set] });
    }
    // Close the receiving mids of speakers no longer in earshot (a modified browser can't keep listening).
    for (const [id, m] of this.members) {
      const set = next.get(id) ?? new Set<string>();
      const gone = [...m.pulled].filter(([speaker]) => !set.has(speaker));
      if (!gone.length) continue;
      for (const [speaker] of gone) {
        m.pulled.delete(speaker);
        this.d.send(id, { type: 'voiceTalking', playerId: speaker, talking: false });
      }
      await this.serial(id, () =>
        this.d.sfu
          ? this.d.sfu
              .close(
                m.sub,
                gone.map(([, mid]) => mid),
              )
              .catch(() => undefined)
          : Promise.resolve(),
      );
    }
    // Someone who can no longer take part (died, banned) is let go.
    for (const id of [...this.members.keys()])
      if (!this.d.canVoice(id) || this.banned(id)) await this.serial(id, () => this.drop(id));
    if (now - this.lastPurge > 3_600_000) {
      this.lastPurge = now;
      this.d.sql.run('DELETE FROM voice_log WHERE at < ?', now - VOICE.logDays * 86_400_000);
    }
  }

  /** Block or unblock someone's voice (both ways): written, noted for reports, and the next tick applies it. */
  block(id: string, other: string, blocked: boolean): boolean {
    if (id === other || !this.d.sql.one('SELECT 1 AS x FROM players WHERE id = ?', other)) return false;
    if (blocked) {
      this.d.sql.run(
        'INSERT OR IGNORE INTO voice_blocks (player_id, blocked_id, at) VALUES (?, ?, ?)',
        id,
        other,
        this.d.clock.now(),
      );
      this.log(id, 'block', { who: other });
    } else {
      this.d.sql.run('DELETE FROM voice_blocks WHERE player_id = ? AND blocked_id = ?', id, other);
    }
    return true;
  }

  /** Who this settler has blocked, with their names (shown only to them). */
  blocks(id: string): { playerId: string; name: string }[] {
    return this.d.sql
      .all<{ blocked_id: string; name: string | null }>(
        'SELECT b.blocked_id, p.name FROM voice_blocks b LEFT JOIN players p ON p.id = b.blocked_id WHERE b.player_id = ? ORDER BY b.at',
        id,
      )
      .map((r) => ({ playerId: r.blocked_id, name: r.name ?? 'someone' }));
  }

  /** Azia's voice ban (text chat is unaffected): for `hours`, or for good. They are let go at the next tick. */
  ban(playerId: string, by: string, hours?: number): void {
    const now = this.d.clock.now();
    this.d.sql.run(
      'INSERT OR REPLACE INTO voice_bans (player_id, at, until, by) VALUES (?, ?, ?, ?)',
      playerId,
      now,
      hours ? now + hours * 3_600_000 : null,
      by,
    );
    this.log(playerId, 'ban', { hours: hours ?? null });
  }

  unban(playerId: string): void {
    this.d.sql.run('DELETE FROM voice_bans WHERE player_id = ?', playerId);
  }

  /** The voice timeline for some players since a time (no audio ever): what a report or Azia's view shows. */
  timeline(ids: readonly string[], since: number) {
    if (!ids.length) return [];
    const marks = ids.map(() => '?').join(',');
    return this.d.sql
      .all<{ at: number; player_id: string; kind: string; detail: string | null }>(
        `SELECT at, player_id, kind, detail FROM voice_log WHERE player_id IN (${marks}) AND at >= ? ORDER BY id`,
        ...ids,
        since,
      )
      .map((r) => ({
        at: r.at,
        playerId: r.player_id,
        kind: r.kind,
        ...(r.detail && { detail: JSON.parse(r.detail) as Record<string, unknown> }),
      }));
  }

  /** Who this settler hears now (for tests and the admin view). */
  hearing(id: string): string[] {
    return [...(this.hear.get(id) ?? [])];
  }

  private fail(e: unknown): { ok: false; status: number; reason: string } {
    if (e instanceof SfuError) return no(e.status, 'the voice service is not available');
    return no(502, 'the voice service is not available');
  }
}

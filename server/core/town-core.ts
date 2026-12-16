// The Town: authoritative state and rules for one world (§13.1, §20). Platform-free; the Durable Object in
// server/town.ts feeds it sockets and alarms, and tools/sim/run.ts feeds it a fake clock.
import { z } from 'zod';
import type { ClientMessage, EntityState, NpcState } from '../../shared/messages.ts';
import { PRIORITY, SIM_CONFIG } from '../../src/sim/config.ts';
import { hollowTime, type Clock } from '../../src/sim/clock.ts';
import { checkMove, distance2d, type Pose } from '../../src/sim/movement.ts';
import { CONVERSATION, shouldWrapUp, type BusyWith } from '../../src/sim/conversation.ts';
import { decideOpener, Encounters, OPENER, type Temperament } from '../../src/sim/openers.ts';
import { createRng, type Rng, type RngState } from '../../src/sim/rng.ts';
import { TEST_NPC, TEST_NPC_TEMPERAMENT } from '../../src/sim/testNpc.ts';
import { NOTE_SYSTEM, noteUser } from '../../src/sim/prompts/lamplighterNote.v1.ts';
import type { Llm } from '../llm/llm.ts';
import { getMeta, migrate, setMeta } from '../migrations/index.ts';
import type { Sql } from '../sql.ts';
import { Conversation } from './conversation.ts';
import { Mind } from './mind.ts';
import { KEEPER, KEEPER_RANGE_M, WELL, Wellkeeper } from './wellkeeper.ts';
import { purgeSeenAlerts, recordAlert, unseenAlerts } from './alerts.ts';
import type { TextRecord } from '../../src/sim/records.ts';
import type { Github } from '../github.ts';
import {
  applyFarewell,
  lastContact,
  open,
  talk,
  writeFarewell,
  type FarewellPayload,
  type TalkDeps,
} from './dialogue.ts';
import { JobQueue, type JobHandler } from './jobs.ts';
import { Outbox, type Transmit } from './net.ts';

export interface TownDeps {
  sql: Sql;
  clock: Clock;
  llm: Llm;
  tx: Transmit;
  worldName: string;
  /** Override the NPC's temperament (tests). */
  temperament?: Temperament;
  /** The design docs, for the Well-keeper (bundled by the DO; empty in Node). */
  docs?: string;
  /** GitHub (Issues only), if Azia set a token: approved prompts are filed and followed there. */
  github?: Github;
  /** Override what the NPC is busy with by time of day (tests). */
  busy?: BusyWith;
  log?: (e: Record<string, unknown>) => void;
}

type Live = Pose & { atMs: number; name: string; dirty: boolean };

const POSE_SAVE_MS = 60_000;
const NoteOutput = z.object({ note: z.string().min(1).max(400) });

export class TownCore {
  readonly sql: Sql;
  readonly clock: Clock;
  readonly outbox: Outbox;
  readonly jobs: JobQueue;
  readonly rng: Rng;
  readonly conv: Conversation;
  readonly mind: Mind;
  readonly keeper: Wellkeeper;
  /** §16.10 care exchanges, per player, for the current conversation only. Memory, never SQL. */
  private readonly care = new Map<string, TextRecord[]>();
  /** Players whose identity is the admin (Azia). Only they see and hear the Well-keeper. */
  private readonly admins = new Set<string>();
  private readonly live = new Map<string, Live>();
  private readonly encounters = new Encounters();
  private readonly log: (e: Record<string, unknown>) => void;

  constructor(private readonly d: TownDeps) {
    this.sql = d.sql;
    this.clock = d.clock;
    this.log = d.log ?? (() => {});
    migrate(d.sql);
    const saved = getMeta(d.sql, 'rng');
    this.rng = createRng(saved ? (JSON.parse(saved) as RngState) : `${d.worldName}:${d.clock.now()}`);
    d.sql.run('INSERT OR IGNORE INTO npc_state (id, name) VALUES (?, ?)', TEST_NPC.id, TEST_NPC.name);
    this.outbox = new Outbox(d.sql, d.tx);
    this.conv = new Conversation(d.sql, TEST_NPC.id, () => {
      if (this.d.tx.connected().length > 0)
        this.outbox.unsequenced(null, {
          type: 'snap',
          tick: this.tickNo(this.clock.now()),
          ...this.snapshot(),
        });
    });
    this.mind = new Mind(d.sql, d.clock, this.rng, TEST_NPC.id, TEST_NPC.name);
    this.keeper = new Wellkeeper({
      sql: d.sql,
      clock: d.clock,
      rng: this.rng,
      llm: d.llm,
      mind: this.mind,
      docs: d.docs ?? '',
      ...(d.github && { github: d.github }),
      facts: () => ({ online: this.d.tx.connected().length, jobs: this.jobs.depth() }),
      log: this.log,
    });
    this.jobs = new JobQueue(d.sql, d.clock, this.rng, {
      plan: this.mind.planHandler(d.llm) as JobHandler<never, never>,
      reflect: this.mind.reflectHandler(d.llm) as JobHandler<never, never>,
      lamplighterNote: this.noteHandler() as JobHandler<never, never>,
      farewell: this.farewellHandler() as JobHandler<never, never>,
    });
  }

  /** A verified identity opens a connection: find or create the player. */
  connect(email: string, name: string): { playerId: string; pose: Pose } {
    const now = this.clock.now();
    return this.sql.tx(() => {
      const p = this.sql.one<{ id: string; x: number; y: number; z: number; rot_y: number }>(
        'SELECT id, x, y, z, rot_y FROM players WHERE email = ?',
        email,
      );
      if (p) {
        this.sql.run('UPDATE players SET name = ?, last_seen = ? WHERE id = ?', name, now, p.id);
        return { playerId: p.id, pose: { x: p.x, y: p.y, z: p.z, rotY: p.rot_y } };
      }
      const id = `p_${now.toString(36)}${this.rng.int(2 ** 30).toString(36)}`;
      // New arrivals appear near the Lamplighter's first lamp until onboarding (P6) places them properly.
      const pose = { x: -4 + this.rng.next() * 2, y: 0, z: -12 + this.rng.next() * 2, rotY: 0 };
      this.sql.run(
        'INSERT INTO players (id, email, name, x, y, z, rot_y, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id,
        email,
        name,
        pose.x,
        pose.y,
        pose.z,
        pose.rotY,
        now,
        now,
      );
      return { playerId: id, pose };
    });
  }

  /** Rebuild the in-memory cache after the DO wakes from hibernation (§20.2: memory is only a cache). */
  restore(playerId: string, name: string, pose: Pose, admin = false): void {
    if (admin) this.admins.add(playerId);
    if (!this.live.has(playerId))
      this.live.set(playerId, { ...pose, name, atMs: this.clock.now(), dirty: false });
  }

  /** First message on a connection. Sends a snapshot, then any reliable messages missed since seqAck. */
  hello(
    playerId: string,
    name: string,
    pose: Pose,
    seqAck: number,
    firstSocket: boolean,
    admin = false,
  ): void {
    const now = this.clock.now();
    if (admin) this.admins.add(playerId);
    this.live.set(playerId, { ...(this.live.get(playerId) ?? pose), name, atMs: now, dirty: false });
    const missed = seqAck > 0 ? this.outbox.since(playerId, seqAck) : null;
    const snap = this.snapshot();
    this.outbox.unsequenced(playerId, {
      type: 'welcome',
      playerId,
      serverTime: now,
      tick: this.tickNo(now),
      ...snap,
      resumed: missed !== null,
    });
    for (const m of missed ?? []) this.d.tx.deliver(playerId, m);
    if (this.admins.has(playerId)) this.keeper.checkSoon();
    if (this.admins.has(playerId))
      this.outbox.unsequenced(playerId, {
        type: 'adminWelcome',
        keeper: { ...KEEPER },
        well: { ...WELL },
        pending: this.keeper.pending(),
        alerts: unseenAlerts(this.sql),
      });
    if (firstSocket) {
      const me = snap.players.find((p) => p.id === playerId);
      if (me) this.outbox.reliable(null, { type: 'joined', player: me }, now, playerId);
    }
  }

  /**
   * Apply a move. If it brings the player into an NPC's range, the NPC may start a conversation: the returned
   * promise settles when that's done (the DO awaits it; nothing else waits on it).
   */
  move(
    playerId: string,
    m: Extract<ClientMessage, { type: 'move' }>,
  ): { pose: Pose; opener?: Promise<boolean> } | undefined {
    const cur = this.live.get(playerId);
    if (!cur) return undefined;
    const now = this.clock.now();
    const v = checkMove(cur, m, now);
    this.live.set(playerId, { ...v.pose, name: cur.name, atMs: now, dirty: true });
    if (v.corrected)
      this.outbox.unsequenced(playerId, { type: 'snap', tick: this.tickNo(now), ...this.snapshot() });
    const opener = this.maybeOpen(playerId, cur.name, v.pose, now);
    return opener ? { pose: v.pose, opener } : { pose: v.pose };
  }

  /** Where the NPC is now (stands still facing its partner while talking). */
  npcPose(): Pose {
    const now = this.clock.now();
    const partner = this.conv.with(now);
    return this.conv.pose(now, partner ? this.live.get(partner) : undefined);
  }

  /** What the NPC is busy with right now, if anything: from its plan (tests may override by phase). */
  busyWith(): string | undefined {
    if (this.d.busy) return this.d.busy[hollowTime(this.clock.now()).phase];
    return this.mind.current().busy ?? undefined;
  }

  private maybeOpen(playerId: string, name: string, pose: Pose, now: number): Promise<boolean> | undefined {
    const npcAt = () => this.npcPose();
    if (!this.encounters.entered(`${playerId}:${TEST_NPC.id}`, distance2d(pose, npcAt()))) return undefined;
    const talkingWith = this.conv.with(now);
    const last = lastContact(this.sql, TEST_NPC.id, playerId);
    const verdict = decideOpener(
      this.d.temperament ?? TEST_NPC_TEMPERAMENT,
      {
        phase: hollowTime(now).phase,
        npcBusyWithOther: !!talkingWith && talkingWith !== playerId,
        msSinceLastOpener: now - last.opener,
        msSinceLastTalk: now - last.talk,
      },
      this.rng,
    );
    this.log({
      ev: 'encounter',
      player: playerId,
      open: verdict.open,
      ...(!verdict.open && { why: verdict.why }),
    });
    if (!verdict.open) return undefined;
    const stillNear = () => {
      const p = this.live.get(playerId);
      return !!p && distance2d(p, npcAt()) <= OPENER.resetRange;
    };
    return open(this.talkDeps(), { playerId, playerName: name }, stillNear).catch((e: unknown) => {
      this.log({ ev: 'opener_error', error: e instanceof Error ? e.message : String(e) });
      return false;
    });
  }

  private talkDeps(): TalkDeps {
    return {
      sql: this.sql,
      clock: this.clock,
      rng: this.rng,
      llm: this.d.llm,
      outbox: this.outbox,
      conv: this.conv,
      poseOf: (id) => this.live.get(id),
      busyWith: () => this.busyWith(),
      life: (playerId) => this.mind.context(playerId),
      remember: (playerId, thought, importance) =>
        this.mind.remember('thought', thought, importance, playerId, true),
      alert: ({ lineId, ...a }) => {
        const alert = recordAlert(this.sql, this.clock, this.rng, a, lineId);
        // Reliable, to every one of Azia's sockets; if she is offline she gets it with adminWelcome on arrival.
        for (const admin of this.admins)
          this.outbox.reliable(admin, { type: 'adminAlert', alert }, this.clock.now());
      },
      care: this.care,
      log: this.log,
    };
  }

  /** Relay batched movement to everyone (§20.4). Returns false if nothing moved. */
  flushMoves(): boolean {
    let any = false;
    for (const p of this.live.values()) if (p.dirty) any = true;
    if (!any) return false;
    this.outbox.unsequenced(null, { type: 'snap', tick: this.tickNo(this.clock.now()), ...this.snapshot() });
    for (const p of this.live.values()) p.dirty = false;
    return true;
  }

  /**
   * A player says something to other players (multiplayer.md §12): to everyone, for the chat log, with where they
   * stood so clients can draw a bubble within ~10 m. Reliable, so it survives a reconnect; a retried msgId is sent
   * once. Not stored beyond the outbox's resume window, and never logged (player text).
   */
  chat(playerId: string, msg: Extract<ClientMessage, { type: 'chat' }>): void {
    const me = this.live.get(playerId);
    if (!me) return;
    const now = this.clock.now();
    const fresh = this.sql.tx(() => {
      if (
        this.sql.one('SELECT 1 AS x FROM idempotency WHERE player_id = ? AND msg_id = ?', playerId, msg.msgId)
      )
        return false;
      this.sql.run(
        "INSERT INTO idempotency (player_id, msg_id, status, at) VALUES (?, ?, 'done', ?)",
        playerId,
        msg.msgId,
        now,
      );
      return true;
    });
    if (!fresh) return;
    this.outbox.reliable(
      null,
      { type: 'chat', fromId: playerId, fromName: me.name, mode: 'say', text: msg.text, x: me.x, z: me.z },
      now,
    );
  }

  talk(playerId: string, msg: Extract<ClientMessage, { type: 'talk' }>): Promise<void> {
    const name = this.live.get(playerId)?.name ?? 'someone';
    return talk(this.talkDeps(), {
      playerId,
      playerName: name,
      msgId: msg.msgId,
      npcId: msg.npcId,
      text: msg.text,
    });
  }

  isAdmin(playerId: string): boolean {
    return this.admins.has(playerId);
  }

  /** Azia talks to the Well-keeper. Anyone else is refused and it's written to the audit log. */
  async adminSay(
    playerId: string,
    actor: string,
    m: Extract<ClientMessage, { type: 'adminSay' }>,
  ): Promise<void> {
    if (!this.refuseNonAdmin(playerId, actor, 'adminSay')) return;
    const me = this.live.get(playerId);
    if (!me || distance2d(me, KEEPER) > KEEPER_RANGE_M) {
      this.outbox.unsequenced(playerId, { type: 'error', code: 'too_far', replyTo: m.msgId });
      return;
    }
    const r = await this.keeper.ask(actor, m.text);
    this.outbox.reliable(
      playerId,
      { type: 'adminReply', replyTo: m.msgId, text: r.text, fallback: r.fallback, actions: r.actions },
      this.clock.now(),
    );
  }

  async adminConfirm(
    playerId: string,
    actor: string,
    m: Extract<ClientMessage, { type: 'adminConfirm' }>,
  ): Promise<void> {
    if (!this.refuseNonAdmin(playerId, actor, 'adminConfirm')) return;
    const r = await this.keeper.confirm(actor, m.actionId, m.accept);
    this.outbox.reliable(playerId, { type: 'adminDone', actionId: m.actionId, ...r }, this.clock.now());
  }

  /** From the alarm: file approved prompts, and while Azia is online tell her how her changes are moving. */
  async keeperTick(): Promise<void> {
    purgeSeenAlerts(this.sql, this.clock);
    await this.keeper.fileQueued('wellkeeper', true);
    if (this.admins.size === 0) return;
    for (const text of await this.keeper.checkProgress())
      for (const a of this.admins) this.outbox.reliable(a, { type: 'adminNews', text }, this.clock.now());
  }

  private refuseNonAdmin(playerId: string, actor: string, what: string): boolean {
    if (this.admins.has(playerId)) return true;
    this.sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      this.clock.now(),
      actor,
      'admin_denied',
      what,
    );
    this.log({ ev: 'admin_denied', player: playerId, what });
    return false;
  }

  /** Last socket for this player closed. */
  leave(playerId: string): void {
    const now = this.clock.now();
    this.savePoses([playerId]);
    this.live.delete(playerId);
    this.encounters.forget(`${playerId}:`);
    this.admins.delete(playerId);
    this.conv.end(playerId, now);
    this.outbox.reliable(null, { type: 'left', playerId }, now);
  }

  snapshot(): { players: EntityState[]; npcs: NpcState[] } {
    const online = new Set(this.d.tx.connected());
    const players = [...this.live.entries()]
      .filter(([id]) => online.has(id))
      .map(([id, p]) => ({ id, name: p.name, x: p.x, y: p.y, z: p.z, rotY: p.rotY }));
    const route = this.conv.route();
    return {
      players,
      npcs: [
        {
          id: TEST_NPC.id,
          name: TEST_NPC.name,
          ...this.npcPose(),
          routeOffsetMs: route.offsetMs,
          pausedAt: route.pausedAt,
        },
      ],
    };
  }

  tickNo(now: number): number {
    return Math.floor(now / SIM_CONFIG.tickMs);
  }

  /**
   * One sim tick (§20.5): numbered and idempotent (a repeated number does nothing), cheap code work only;
   * AI work is enqueued. Returns when the next alarm should fire.
   */
  tick(): { ran: boolean; nextAt: number } {
    const now = this.clock.now();
    const n = this.tickNo(now);
    const online = this.d.tx.connected().length > 0;
    const nextAt = () => {
      const due = this.jobs.depth().oldestDueAt;
      const base = now + (online ? SIM_CONFIG.tickMs : SIM_CONFIG.quietTickMs);
      return due !== null ? Math.max(now + 1_000, Math.min(base, due)) : base;
    };
    if (n <= Number(getMeta(this.sql, 'last_tick') ?? -1)) return { ran: false, nextAt: nextAt() };

    const t = hollowTime(now);
    this.sql.tx(() => {
      this.endOrWrapUp(now);
      this.followPlan(now, t);
      if (now - Number(getMeta(this.sql, 'last_pose_save') ?? 0) >= POSE_SAVE_MS) {
        this.savePoses([...this.live.keys()]);
        setMeta(this.sql, 'last_pose_save', String(now));
      }
      if (t.hour >= 18)
        this.jobs.enqueue(
          'lamplighterNote',
          { dayKey: t.dayKey },
          { priority: PRIORITY.chronicle, dedupeKey: `note:${t.dayKey}` },
        );
      this.outbox.trim();
      this.sql.run('DELETE FROM idempotency WHERE at < ?', now - 86_400_000);
      setMeta(this.sql, 'last_tick', String(n));
      setMeta(this.sql, 'rng', JSON.stringify(this.rng.state()));
    });
    if (online) this.outbox.unsequenced(null, { type: 'snap', tick: n, ...this.snapshot() });
    return { ran: true, nextAt: nextAt() };
  }

  /** The NPC ends conversations itself (npcs.md §5.5g): lease expired, walked away, a lull, or busy. */
  private endOrWrapUp(now: number): void {
    const r = this.conv.row();
    if (!r.busy_with) {
      if (r.paused_at !== null && r.plan_still === 0) this.conv.resume(now); // a pause nobody holds (e.g. a crash)
      return;
    }
    const partner = this.live.get(r.busy_with);
    if (r.busy_until <= now || !partner || distance2d(partner, this.npcPose()) > CONVERSATION.walkAwayM) {
      this.log({
        ev: 'conversation_end',
        player: r.busy_with,
        why: r.busy_until <= now ? 'lease' : 'walked_away',
      });
      this.conv.end(r.busy_with, now);
      return;
    }
    const turnInFlight = !!this.sql.one(
      "SELECT 1 AS x FROM idempotency WHERE player_id = ? AND status = 'pending'",
      r.busy_with,
    );
    const wrap = shouldWrapUp({
      now,
      lastActivity: r.last_activity,
      exchanges: r.exchanges,
      busy: !!this.busyWith(),
      turnInFlight,
    });
    if (!wrap) return;
    const payload: FarewellPayload = {
      playerId: r.busy_with,
      playerName: partner.name,
      lastActivity: r.last_activity,
      reason: wrap,
    };
    this.jobs.enqueue('farewell', payload, {
      priority: PRIORITY.overhear,
      dedupeKey: `bye:${r.busy_with}:${r.last_activity}`,
    });
  }

  /** The day runs on the NPC's own plan (§14.1): write it in the morning, reflect at night, move by it. */
  private followPlan(now: number, t: ReturnType<typeof hollowTime>): void {
    if (t.hour >= 5)
      this.jobs.enqueue(
        'plan',
        { dayKey: t.dayKey },
        { priority: PRIORITY.reflection, dedupeKey: `plan:${t.dayKey}` },
      );
    if (t.hour >= 22)
      this.jobs.enqueue(
        'reflect',
        { dayKey: t.dayKey },
        { priority: PRIORITY.reflection, dedupeKey: `reflect:${t.dayKey}` },
      );
    this.conv.hold(this.d.busy ? false : this.mind.current(now).still, now);
  }

  private farewellHandler(): JobHandler<FarewellPayload, { text: string; fallback: boolean }> {
    return {
      run: (f) => writeFarewell(this.talkDeps(), f),
      apply: (out, f) => {
        if (applyFarewell(this.talkDeps(), f, out))
          this.log({ ev: 'farewell', player: f.playerId, why: f.reason });
      },
      fallback: () => {}, // writeFarewell never throws for AI trouble; a crash just means no goodbye this time
    };
  }

  private savePoses(ids: string[]): void {
    for (const id of ids) {
      const p = this.live.get(id);
      if (p)
        this.sql.run(
          'UPDATE players SET x = ?, y = ?, z = ?, rot_y = ?, last_seen = ? WHERE id = ?',
          p.x,
          p.y,
          p.z,
          p.rotY,
          this.clock.now(),
          id,
        );
    }
  }

  private noteHandler(): JobHandler<{ dayKey: string }, { text: string; fallback: boolean }> {
    return {
      run: async ({ dayKey }) => {
        const talked =
          this.sql.one<{ n: number }>(
            'SELECT COUNT(DISTINCT player_id) AS n FROM lines WHERE npc_id = ? AND at > ?',
            TEST_NPC.id,
            this.clock.now() - 86_400_000,
          )?.n ?? 0;
        const res = await this.d.llm.call({
          job: 'chronicle',
          system: NOTE_SYSTEM,
          user: noteUser(dayKey, hollowTime(this.clock.now()).phase, talked),
          schema: NoteOutput,
          priority: PRIORITY.chronicle,
          npcId: TEST_NPC.id,
          mock: () => ({
            note: `${dayKey}: the third lamp by the reeds burned blue for a while. ${talked} settler(s) stopped to talk.`,
          }),
        });
        if (res.ok) return { text: res.value.note, fallback: false };
        if (res.reason === 'budget')
          return { text: 'No note tonight. The Lamplighter is resting.', fallback: true };
        throw new Error(`note: ${res.reason}`); // retried with backoff, then the fallback below
      },
      apply: (r, { dayKey }) =>
        this.sql.run(
          'INSERT OR IGNORE INTO notes (id, npc_id, day_key, text, fallback, at) VALUES (?, ?, ?, ?, ?, ?)',
          `note:${dayKey}`,
          TEST_NPC.id,
          dayKey,
          r.text,
          r.fallback ? 1 : 0,
          this.clock.now(),
        ),
      fallback: ({ dayKey }) =>
        this.sql.run(
          'INSERT OR IGNORE INTO notes (id, npc_id, day_key, text, fallback, at) VALUES (?, ?, ?, ?, 1, ?)',
          `note:${dayKey}`,
          TEST_NPC.id,
          dayKey,
          "The Lamplighter's note is only a smudge of soot tonight.",
          this.clock.now(),
        ),
    };
  }
}

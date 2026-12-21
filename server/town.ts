// Town Durable Object (§13.1, §20.1): one per world. A thin shell around TownCore: hibernating WebSockets,
// alarms, and the admin API. All rules live in core/.
import { cloudflareSfu } from './voice/cloudflare.ts';
import { handleVoice } from './core/voice-http.ts';
import { ALL_FEATURES } from '../src/sim/features.ts';
import { DurableObject } from 'cloudflare:workers';
import { ClientMessage, type ServerMessage } from '../shared/messages.ts';
import {
  LONG_MESSAGE_TYPES,
  MAX_LONG_MESSAGE_BYTES,
  MAX_MESSAGE_BYTES,
  MIN_PROTOCOL_VERSION,
  PROTOCOL_VERSION,
  RELAY_HZ,
} from '../shared/protocol.ts';
import type { Pose } from '../src/sim/movement.ts';
import { handleAdmin } from './admin.ts';
import { TownCore } from './core/town-core.ts';
import type { Env } from './env.ts';
import { isAdmin, readIdentity } from './identity.ts';
import { DESIGN_DOCS } from './docs-bundle.ts';
import { githubFor } from './github.ts';
import { anthropicTransport } from './llm/anthropic.ts';
import { Llm, sqlFixtures } from './llm/llm.ts';
import { RateLimiter } from './ratelimit.ts';
import { doSql } from './do-sql.ts';
import { r2Backups } from './backup-store.ts';
import {
  backupDue,
  dailyBackup,
  dump,
  fingerprint,
  manualKey,
  markBackupDone,
  markBackupTried,
  restore,
} from './core/backup.ts';
import { SCHEMA_VERSION } from './migrations/index.ts';
import type { Sql } from './sql.ts';
import { exportAccount } from './core/account-data.ts';
import { accountEmails, bannedByHash, DeleteIncomplete, reapplyDeletions } from './core/account-delete.ts';
import { getMeta, setMeta } from './migrations/index.ts';
import { inviteHash } from './invite-hash.ts';

/** Survives hibernation with the socket (16 KB max). */
interface Attachment {
  playerId: string;
  name: string;
  pose: Pose;
  lastMsgAt: number;
  helloDone: boolean;
  /** Set once at connect from the verified identity: only Azia's sockets are admin. */
  admin: boolean;
  email: string;
}

const HEARTBEAT_TIMEOUT_MS = 70_000;
const clock = { now: () => Date.now() };

export class Town extends DurableObject<Env> {
  private core!: TownCore;
  private sql!: Sql;
  private llm!: Llm;
  private readonly limiter = new RateLimiter();
  private flushTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Heartbeats are answered without waking the object (§20.4).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    void ctx.blockConcurrencyWhile(async () => {
      const sql = doSql(ctx.storage);
      this.sql = sql;
      await this.backupBeforeMigrating(sql);
      this.boot(sql);
      if ((await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 1_000);
    });
  }

  /** A backup before any migration runs (backend.md §20.9): only when the stored schema is behind this code's. */
  private async backupBeforeMigrating(sql: Sql): Promise<void> {
    if (!this.env.BACKUPS) return;
    const hasMeta = sql.one("SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = 'meta'");
    if (!hasMeta) return; // a brand-new world: nothing to keep
    const from = Number(
      sql.one<{ value: string }>("SELECT value FROM meta WHERE key = 'schema_version'")?.value ?? 0,
    );
    if (from >= SCHEMA_VERSION) return;
    const now = Date.now();
    const key = manualKey(this.env.WORLD_NAME, `premigrate-${from}-${SCHEMA_VERSION}`, now);
    const { bytes } = await r2Backups(this.env.BACKUPS).put(key, dump(sql, this.env.WORLD_NAME, now));
    log({ ev: 'backup_done', why: 'premigrate', key, bytes });
  }

  /** The town over its storage: the AI client and the core (which runs the migrations). Again after a restore. */
  private boot(sql: Sql): void {
    const { env } = this;
    this.llm = new Llm({
      sql,
      clock,
      mode: env.LLM_MODE,
      ...(env.ANTHROPIC_API_KEY && { transport: anthropicTransport(env.ANTHROPIC_API_KEY) }),
      fixtures: sqlFixtures(sql, clock),
      onAlert: (f, usd) => {
        log({ ev: 'budget_alert', fraction: f, monthUsd: usd });
        this.core.ops.raise('budget', {
          percent: Math.round(f * 100),
          monthUsd: Math.round(usd * 100) / 100,
        });
      },
      onHardDay: () => this.core.ops.raise('hard_day', { capUsd: Number(env.HARD_DAILY_USD) }),
      onCircuitOpen: (failures) => this.core.ops.raise('error_spike', { failures }),
      ...(Number(env.HARD_DAILY_USD) > 0 && { hardDailyUsd: Number(env.HARD_DAILY_USD) }),
      log,
    });
    const gh = githubFor(env); // none unless LLM_MODE is live and a token is set
    this.core = new TownCore({
      sql,
      clock,
      llm: this.llm,
      tx: this.transmit(),
      worldName: env.WORLD_NAME,
      ...(env.DEFERRED_SYSTEMS === 'on' && { features: ALL_FEATURES }),
      chess: env.CHESS === 'on',
      sfu: env.VOICE === 'on' ? cloudflareSfu(env) : null,
      firstSettler: true,
      invites: env.INVITES === 'on',
      arrivals: true,
      newArrival: env.NEW_ARRIVAL === 'on',
      testSignals: env.LLM_MODE !== 'live',
      docs: DESIGN_DOCS,
      ...(gh && { github: gh }),
      log,
    });
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      if (a) this.core.restore(a.playerId, a.name, a.pose, a.admin);
    }
  }

  override async fetch(req: Request): Promise<Response> {
    const id = await readIdentity(req, this.env.INTERNAL_SECRET, Date.now());
    if (!id) return new Response('forbidden', { status: 403 });
    const url = new URL(req.url);
    // The Worker's cron (server/worker.ts scheduled): only it can sign a request, and it never forwards /internal/.
    if (url.pathname === '/internal/watchdog') {
      const r = this.core.watchdog();
      // Whatever happened to the alarm, start it again: a stopped world restarts on its own within 5 minutes.
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 1_000);
      return new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } });
    }
    if (url.pathname.startsWith('/admin/')) {
      if (!isAdmin(id, this.env)) return new Response('forbidden', { status: 403 });
      if (url.pathname.startsWith('/admin/backup') || url.pathname === '/admin/restore')
        return this.backupAdmin(req, url, id.email);
      return handleAdmin(req, url, id, {
        core: this.core,
        llm: this.llm,
        sockets: this.ctx.getWebSockets().length,
        // A ban closes the settler's open connections at once (specs/trials.md §2).
        kick: (playerId) => {
          for (const ws of this.ctx.getWebSockets(playerId))
            ws.close(4003, 'this settler has left the hollow');
        },
      });
    }
    if (url.pathname === '/me/export' && req.method === 'GET') return this.exportMine(id.email);
    // An invite code, typed before a new account connects: in the body (never a URL, so no log holds it), hashed here.
    if (url.pathname === '/me/invite' && req.method === 'POST') {
      const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
      const typed = typeof body?.code === 'string' ? body.code.slice(0, 40) : null;
      const r = this.core.invites.claim(id.email, await inviteHash(typed));
      return new Response(JSON.stringify(r), {
        status: 'ok' in r ? 200 : r.refused === 'invite_wait' ? 429 : 400,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      });
    }
    if (url.pathname.startsWith('/voice/')) return this.voiceHttp(req, url, id.email);
    if (url.pathname !== '/ws' || req.headers.get('Upgrade') !== 'websocket')
      return new Response('not found', { status: 404 });

    // A banned settler (specs/trials.md §2): the socket opens and closes at once with 4003, so the browser can read
    // why (a refused upgrade only shows as a failed connection) and stops reconnecting.
    if (
      this.core.isBanned(id.email) ||
      bannedByHash(doSql(this.ctx.storage), await this.emailHash(id.email))
    ) {
      const gone = new WebSocketPair();
      gone[1].accept();
      gone[1].close(4003, 'this settler has left the hollow');
      return new Response(null, { status: 101, webSocket: gone[0] });
    }
    // Adults only (Azia, 2026-12-16): a new account needs the client's "I'm 18 or older" (`adult=1`, asked before it
    // connects). Without it nothing is stored, and the socket closes at once with 4005 so the browser can say why.
    // Dev identities are test players, all adults.
    const adult = url.searchParams.get('adult') === '1' || this.env.DEV_IDENTITY === 'true';
    // Invite codes (accounts.md §17): a new account also needs a code held for it (POST /me/invite first), or the socket
    // closes with 4008 and the reason.
    const joined = this.core.connect(id.email, id.name, adult);
    if ('refused' in joined) {
      const gone = new WebSocketPair();
      gone[1].accept();
      gone[1].close(joined.refused === 'adults_only' ? 4005 : 4008, joined.refused);
      return new Response(null, { status: 101, webSocket: gone[0] });
    }
    const { playerId, pose } = joined;
    // Local test accounts (bots, e2e) skip settler creation unless the URL asks for it (`&create=1`). Staging, behind
    // its gate, is like production: a new account makes its settler first.
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (this.env.DEV_IDENTITY === 'true' && local && url.searchParams.get('create') !== '1')
      this.core.defaultSettler(playerId);
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server, [playerId]);
    const a: Attachment = {
      playerId,
      name: id.name,
      pose,
      lastMsgAt: Date.now(),
      helloDone: false,
      admin: isAdmin(id, this.env),
      email: id.email,
    };
    server.serializeAttachment(a);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const a = ws.deserializeAttachment() as Attachment;
    const now = Date.now();
    const size = typeof data === 'string' ? data.length : data.byteLength;
    if (size > MAX_LONG_MESSAGE_BYTES) return this.drop(ws, a, 'oversized');
    let raw: unknown;
    try {
      raw = JSON.parse(typeof data === 'string' ? data : new TextDecoder().decode(data));
    } catch {
      return this.drop(ws, a, 'not_json');
    }
    // Only a journal draft may be long; everything else keeps the small cap.
    if (
      size > MAX_MESSAGE_BYTES &&
      !LONG_MESSAGE_TYPES.includes((raw as { type?: unknown } | null)?.type as string)
    )
      return this.drop(ws, a, 'oversized');
    const parsed = ClientMessage.safeParse(raw);
    if (!parsed.success) return this.drop(ws, a, 'schema');
    const m = parsed.data;
    if (m.v < MIN_PROTOCOL_VERSION || m.v > PROTOCOL_VERSION) {
      this.send(ws, {
        type: 'refresh',
        v: PROTOCOL_VERSION,
        seq: 0,
        reason: 'The hollow has changed. Refresh to continue.',
      });
      return ws.close(4001, 'protocol');
    }
    // A new account waits at the arrival bank until its first settler is made (welcome.needsSettler).
    const gate = this.core.gate(a.playerId, m.type);
    if (gate === 'drop') return;
    if (gate === 'refuse')
      return this.send(ws, {
        type: 'error',
        v: PROTOCOL_VERSION,
        seq: 0,
        code: 'settle_first',
        replyTo: m.msgId,
      });
    if (!this.limiter.allow(a.playerId, m.type, now)) {
      // Movement floods are just dropped; other floods get told.
      if (m.type !== 'move')
        this.send(ws, { type: 'error', v: PROTOCOL_VERSION, seq: 0, code: 'rate_limited', replyTo: m.msgId });
      return;
    }
    a.lastMsgAt = now;

    if (m.type === 'hello') {
      const first =
        this.ctx.getWebSockets(a.playerId).filter((w) => (w.deserializeAttachment() as Attachment).helloDone)
          .length === 0;
      a.helloDone = true;
      ws.serializeAttachment(a);
      this.core.hello(a.playerId, a.name, a.pose, m.seqAck, first, a.admin);
      return;
    }
    if (!a.helloDone) {
      this.send(ws, { type: 'error', v: PROTOCOL_VERSION, seq: 0, code: 'not_joined', replyTo: m.msgId });
      return;
    }
    if (m.type === 'move') {
      const moved = this.core.move(a.playerId, m);
      if (moved) a.pose = moved.pose;
      ws.serializeAttachment(a);
      this.scheduleFlush();
      if (moved?.opener) await moved.opener; // the NPC decided to start a conversation
    } else if (m.type === 'talk') {
      ws.serializeAttachment(a);
      await this.core.talk(a.playerId, m);
    } else if (m.type === 'adminSay') {
      ws.serializeAttachment(a);
      await this.core.adminSay(a.playerId, a.email, m);
    } else if (m.type === 'adminConfirm') {
      ws.serializeAttachment(a);
      await this.core.adminConfirm(a.playerId, a.email, m);
    } else if (m.type === 'chat') {
      ws.serializeAttachment(a);
      this.core.chat(a.playerId, m);
    } else if (m.type === 'rebirth') {
      ws.serializeAttachment(a);
      // A new life is made: this socket belongs to the one who died, so close it and let the client come back as
      // the new person (survival.md §16.6).
      if (this.core.rebirth(a.playerId, m)) {
        for (const w of this.ctx.getWebSockets(a.playerId)) w.close(4004, 'a new life');
      }
    } else if (m.type === 'bugReport') {
      ws.serializeAttachment(a);
      this.core.bugReport(a.playerId, m);
    } else if (m.type === 'lessonReport') {
      this.core.lessonReport(a.playerId, m);
    } else if (m.type === 'offer') {
      this.core.offer(a.playerId, m);
    } else if (m.type === 'together') {
      this.core.together(a.playerId, m);
    } else if (m.type === 'lessonSkip') {
      this.core.lessonSkip(a.playerId);
    } else if (m.type === 'noticesSeen') {
      this.core.noticesSeen(a.playerId, m.version);
    } else if (m.type === 'deleteAccount') {
      await this.deleteAccount(ws, a.playerId, m.msgId, m.confirm);
    } else if (m.type === 'journalSave') {
      this.core.journalSave(a.playerId, m);
    } else if (m.type === 'journalDelete') {
      this.core.journalDelete(a.playerId, m);
    } else if (m.type === 'settle') {
      ws.serializeAttachment(a);
      this.core.settle(a.playerId, m);
    } else if (m.type === 'report') {
      ws.serializeAttachment(a);
      this.core.report(a.playerId, m);
    } else if (m.type === 'act') {
      ws.serializeAttachment(a);
      this.core.act(a.playerId, m);
    } else if (m.type === 'ask') {
      ws.serializeAttachment(a);
      this.core.ask(a.playerId, m);
    } else if (m.type === 'deal') {
      ws.serializeAttachment(a);
      this.core.deal(a.playerId, m);
    } else if (m.type === 'chess') {
      ws.serializeAttachment(a);
      this.core.chess(a.playerId, m);
    } else if (m.type === 'voiceBlock') {
      this.core.voiceBlock(a.playerId, m);
    } else if (m.type === 'voiceTalk') {
      this.core.voice.talk(a.playerId, m.talking);
    } else if (m.type === 'typing') {
      this.core.typing(a.playerId, m.npcId);
    } else if (m.type === 'talkLeave') {
      this.core.talkLeave(a.playerId, m.npcId);
    } else if (m.type === 'ping') {
      ws.serializeAttachment(a);
      this.send(ws, { type: 'pong', v: PROTOCOL_VERSION, seq: 0, serverTime: now });
    }
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    this.closed(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    this.closed(ws);
  }

  /** The daily backup (backend.md §20.9): once a New York night; a failure is logged and tried again later. */
  private async nightlyBackup(): Promise<void> {
    if (!this.env.BACKUPS) return;
    const now = Date.now();
    const day = backupDue(this.sql, now);
    if (!day) return;
    markBackupTried(this.sql, now);
    try {
      const r = await dailyBackup(this.sql, r2Backups(this.env.BACKUPS), this.env.WORLD_NAME, now, day);
      markBackupDone(this.sql, day);
      log({ ev: 'backup_done', why: 'daily', ...r });
    } catch (e) {
      log({ ev: 'backup_failed', why: 'daily', day, error: e instanceof Error ? e.message : String(e) });
      this.core.ops.raise('backup_failed', { day });
    }
  }

  private audit(actor: string, action: string, detail: string): void {
    this.sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      Date.now(),
      actor,
      action,
      detail,
    );
  }

  /**
   * Admin backups (audited): GET /admin/backups lists them; POST /admin/backup?why=predeploy|manual takes one now;
   * POST /admin/restore {key} replaces this world with one, only where RESTORE_ALLOWED is "on". A restore drops every
   * connection (4006) and boots the town afresh over the restored storage; clients reconnect into it.
   */
  private async backupAdmin(req: Request, url: URL, actor: string): Promise<Response> {
    const json = (v: unknown, status = 200) =>
      new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
    if (!this.env.BACKUPS) return json({ error: 'no backup bucket here' }, 501);
    const store = r2Backups(this.env.BACKUPS);
    const world = this.env.WORLD_NAME;
    if (req.method === 'GET' && url.pathname === '/admin/backups')
      return json(await store.list(url.searchParams.get('world') === '*' ? 'backups/' : `backups/${world}/`));
    if (req.method === 'POST' && url.pathname === '/admin/backup') {
      const why = url.searchParams.get('why') === 'predeploy' ? 'predeploy' : 'manual';
      const now = Date.now();
      const key = manualKey(world, why, now);
      // Dumped and fingerprinted in one synchronous step: nothing ticks in between, so they describe the same world.
      const lines = dump(this.sql, world, now);
      const tables = fingerprint(this.sql);
      const { bytes } = await store.put(key, lines);
      this.audit(actor, 'backup', key);
      log({ ev: 'backup_done', why, key, bytes });
      return json({ key, bytes, tables });
    }
    if (req.method === 'POST' && url.pathname === '/admin/restore') {
      if (this.env.RESTORE_ALLOWED !== 'on') return json({ error: 'restore is not allowed here' }, 403);
      const body = (await req.json().catch(() => null)) as { key?: unknown } | null;
      const key = typeof body?.key === 'string' ? body.key : '';
      if (!key.startsWith('backups/')) return json({ error: 'key: a backups/… object' }, 400);
      const lines = await store.get(key);
      if (!lines) return json({ error: 'no such backup' }, 404);
      const r = await this.ctx.blockConcurrencyWhile(async () => {
        for (const ws of this.ctx.getWebSockets()) ws.close(4006, 'the hollow was restored');
        // Deleted accounts stay deleted (backend.md §20.10): keep the list and the salt from before the restore, then
        // delete again everyone on it who the backup brings back.
        const gone = this.sql.all<{ email_hash: string; at: number; banned: number }>(
          'SELECT email_hash, at, banned FROM deleted_accounts',
        );
        const salt = getMeta(this.sql, 'account_salt');
        const done = restore(this.sql, lines);
        if (salt) setMeta(this.sql, 'account_salt', salt);
        const hashes = new Map<string, string>();
        for (const email of accountEmails(this.sql)) hashes.set(email, await this.emailHash(email));
        const redeleted = reapplyDeletions(this.sql, hashes, gone, Date.now());
        const tables = fingerprint(this.sql); // before the town boots and anything ticks
        this.boot(this.sql);
        this.audit(actor, 'restore', key);
        return { ...done, redeleted, tables };
      });
      log({ ev: 'restore_done', key, ...r });
      return json({ key, ...r });
    }
    return json({ error: 'not found' }, 404);
  }

  /**
   * "Export my data" (backend.md §20.10): everything tied to this account, every life, as a JSON download. At most
   * once an hour per account; each export is in the audit log.
   */
  /**
   * Voice over HTTPS (plan A2): the browser asks us, we ask the media server, so the secret never leaves here and a
   * settler can only pull voices the rules say are in earshot. POST /voice/start, /publish, /pull, /renegotiate, /leave.
   */
  private async voiceHttp(req: Request, url: URL, email: string): Promise<Response> {
    const json = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
      });
    if (req.method !== 'POST') return json(405, { reason: 'POST only' });
    const hub = this.core.voice;
    if (!hub.on) return json(404, { reason: 'voice is off' });
    const row = doSql(this.ctx.storage).one<{ id: string }>('SELECT id FROM players WHERE email = ?', email);
    if (!row) return json(403, { reason: 'not here' });
    if (!this.limiter.allow(row.id, 'voice', Date.now())) return json(429, { reason: 'slow down' });
    const raw = await req.text();
    if (raw.length > 20_000) return json(413, { reason: 'too big' });
    let body: unknown;
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return json(400, { reason: 'not json' });
    }
    const op = url.pathname.slice('/voice/'.length);
    const r = await handleVoice(hub, row.id, op, body);
    return json(r.status, r.body);
  }

  private exportMine(email: string): Response {
    const sql = doSql(this.ctx.storage);
    const now = Date.now();
    const last = sql.one<{ at: number | null }>(
      "SELECT MAX(at) AS at FROM audit_log WHERE actor = ? AND action = 'export'",
      email,
    )?.at;
    if (last && now - last < 3_600_000)
      return new Response('one export an hour: try again later', { status: 429 });
    const doc = exportAccount(sql, email, now);
    if (!doc) return new Response('no account here yet', { status: 404 });
    sql.run(
      'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
      now,
      email,
      'export',
      '',
    );
    log({ ev: 'account_export', tables: Object.keys(doc.tables).length });
    return new Response(JSON.stringify(doc, null, 1), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': `attachment; filename="lantern-hollow-${new Date(now).toISOString().slice(0, 10)}.json"`,
        'cache-control': 'no-store',
      },
    });
  }

  /**
   * A salted hash of an account's email (SHA-256): all that's kept of a deleted account (backend.md §20.10). The salt
   * is made once per world with real randomness and kept in meta.
   */
  private async emailHash(email: string): Promise<string> {
    const sql = doSql(this.ctx.storage);
    let salt = getMeta(sql, 'account_salt');
    if (!salt) {
      salt = [...crypto.getRandomValues(new Uint8Array(16))]
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setMeta(sql, 'account_salt', salt);
    }
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${salt}:${email.toLowerCase()}`),
    );
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Delete my account (backend.md §20.10): checked against the settler's name (or DELETE), done in one transaction,
   * audited by hash only; then every socket of theirs closes with 4007. If anything would still name them, nothing is
   * changed, they're told it failed, and it's logged loudly for Azia.
   */
  private async deleteAccount(
    ws: WebSocket,
    playerId: string,
    msgId: string,
    confirm: string,
  ): Promise<void> {
    const refuse = (reason: 'mismatch' | 'failed') =>
      this.send(ws, {
        type: 'error',
        v: PROTOCOL_VERSION,
        seq: 0,
        code: 'delete_refused',
        replyTo: msgId,
        reason,
      });
    if (!this.core.deleteConfirmed(playerId, confirm)) return refuse('mismatch');
    const email = this.core.emailOf(playerId);
    if (!email) return refuse('failed');
    const hash = await this.emailHash(email);
    try {
      const r = this.core.deleteMine(playerId, hash);
      if (!r) return refuse('failed');
      const sql = doSql(this.ctx.storage);
      sql.run(
        'INSERT INTO audit_log (at, actor, action, detail) VALUES (?, ?, ?, ?)',
        Date.now(),
        `deleted:${hash.slice(0, 8)}`,
        'account_deleted',
        JSON.stringify({ lives: r.ids, deleted: r.deleted, anonymised: r.anonymised }),
      );
      log({ ev: 'account_deleted', lives: r.ids, tables: Object.keys(r.deleted).length });
    } catch (e) {
      // ev name is what alerts watch for (§20.10: a deletion that leaves them named fails loudly).
      log({
        ev: 'account_delete_failed',
        leftovers: e instanceof DeleteIncomplete ? e.leftovers : [],
        error: e instanceof Error ? e.message.slice(0, 200) : 'unknown',
      });
      this.core.ops.raise('account_delete_failed', {
        leftovers: e instanceof DeleteIncomplete ? e.leftovers.length : -1,
      });
      return refuse('failed');
    }
    for (const w of this.ctx.getWebSockets(playerId)) {
      this.send(w, { type: 'accountDeleted', v: PROTOCOL_VERSION, seq: 0, replyTo: msgId });
      w.close(4007, 'account deleted');
    }
  }

  override async alarm(): Promise<void> {
    let next = Date.now() + 5_000;
    try {
      this.reapDeadSockets();
      next = this.core.tick().nextAt;
      await this.nightlyBackup();
      await this.core.jobs.runDue();
      await this.core.keeperTick();
    } catch (e) {
      log({ ev: 'tick_error', error: e instanceof Error ? e.message : String(e) });
    } finally {
      // Always reschedule: the alarm's own retries give up after six (Cloudflare docs).
      await this.ctx.storage.setAlarm(next);
    }
  }

  private closed(ws: WebSocket): void {
    const a = ws.deserializeAttachment() as Attachment | null;
    if (!a) return;
    const others = this.ctx.getWebSockets(a.playerId).filter((w) => w !== ws);
    if (others.length === 0) {
      this.core.leave(a.playerId);
      this.limiter.forget(a.playerId);
    }
  }

  private reapDeadSockets(): void {
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() as Attachment | null;
      const lastPing = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
      if (a && now - Math.max(a.lastMsgAt, lastPing) > HEARTBEAT_TIMEOUT_MS) {
        ws.close(4002, 'timeout');
        this.closed(ws);
      }
    }
  }

  /** Batch movement relays at RELAY_HZ. The timer only exists while players are moving. */
  private scheduleFlush(): void {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = undefined;
      this.core.flushMoves();
    }, 1000 / RELAY_HZ);
  }

  private drop(ws: WebSocket, a: Attachment, why: string): void {
    log({ ev: 'bad_message', player: a.playerId, why });
    this.send(ws, { type: 'error', v: PROTOCOL_VERSION, seq: 0, code: 'bad_message' });
  }

  private send(ws: WebSocket, m: ServerMessage): void {
    try {
      ws.send(JSON.stringify(m));
    } catch {
      /* socket already closing */
    }
  }

  private transmit() {
    return {
      deliver: (to: string | null, m: ServerMessage, except?: string) => {
        const body = JSON.stringify(m);
        for (const ws of to ? this.ctx.getWebSockets(to) : this.ctx.getWebSockets()) {
          const a = ws.deserializeAttachment() as Attachment | null;
          if (!a?.helloDone || a.playerId === except) continue;
          try {
            ws.send(body);
          } catch {
            /* closing */
          }
        }
      },
      connected: () => [
        ...new Set(
          this.ctx
            .getWebSockets()
            .map((w) => w.deserializeAttachment() as Attachment | null)
            .filter((a): a is Attachment => !!a?.helloDone)
            .map((a) => a.playerId),
        ),
      ],
    };
  }
}

/** Structured logs: ids, types, sizes, timings. Never message text or secrets (§19.9). */
function log(e: Record<string, unknown>): void {
  console.log(JSON.stringify({ at: new Date().toISOString(), ...e }));
}

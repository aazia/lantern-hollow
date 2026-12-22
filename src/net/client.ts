// The browser's one way to the server (§19.2 rule 5, §20.4): reconnect with backoff and jitter, resume from
// the last seq seen, retry unanswered talk messages with the same msgId (the server answers each msgId once).
import { ServerMessage, type ClientMessage } from '../../shared/messages.ts';
import { MOVE_SEND_HZ, PROTOCOL_VERSION } from '../../shared/protocol.ts';
import { TypingThrottle } from './typing.ts';

type Status = 'connecting' | 'online' | 'reconnecting' | 'refresh' | 'left' | 'adults';
/** The server's close code for a settler who has been banned (backend1's #226): never reconnect. */
export const CLOSE_LEFT = 4003;
/** A new account without `adult=1` (accounts.md §17: adults only): nothing was stored; ask, then connect again. */
export const CLOSE_ADULTS_ONLY = 4005;
/** The server made your new life (`reborn`) and closes the old one's socket: reconnect now, as the new person. */
export const CLOSE_REBORN = 4004;
type Outgoing = ClientMessage extends infer M
  ? M extends ClientMessage
    ? Omit<M, 'v' | 'msgId' | 'seqAck'>
    : never
  : never;

export interface NetHandlers {
  message(m: ServerMessage): void;
  status(s: Status): void;
}

const HEARTBEAT_MS = 20_000;

export class NetClient {
  private ws: WebSocket | undefined;
  private seqAck = 0;
  private attempt = 0;
  private lastMoveAt = 0;
  private readonly typingThrottle = new TypingThrottle();
  /** Talk and survival actions not yet answered: resent with the same msgId after a reconnect (applied once). */
  private pending = new Map<string, Outgoing & { type: 'talk' | 'act' | 'report' | 'deal' | 'chess' }>();
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private stopped = false;

  constructor(
    private url: string,
    private readonly name: string,
    private readonly h: NetHandlers,
  ) {}

  /** Connect again at another address (after the 18+ question, with `adult=1`), from a fresh start. */
  reconnectTo(url: string): void {
    this.url = url;
    this.stopped = false;
    this.attempt = 0;
    this.connect();
  }

  connect(): void {
    this.h.status(this.attempt === 0 ? 'connecting' : 'reconnecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => {
      this.attempt = 0;
      this.raw({ type: 'hello', name: this.name });
      for (const [msgId, m] of this.pending) this.raw(m, msgId); // same msgId: applied once
      this.heartbeat = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), HEARTBEAT_MS);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      let parsed;
      try {
        parsed = ServerMessage.safeParse(JSON.parse(String(e.data)));
      } catch {
        return;
      }
      if (!parsed.success) return;
      const m = parsed.data;
      if (m.seq > 0) {
        if (m.seq <= this.seqAck) return; // duplicate after resume
        this.seqAck = m.seq;
      }
      if (m.type === 'welcome') this.h.status('online');
      if (
        m.type === 'npcSay' ||
        m.type === 'survival' ||
        m.type === 'reportDone' ||
        m.type === 'dealDone' ||
        m.type === 'dealCard' ||
        m.type === 'dealWares' ||
        (m.type === 'error' && m.replyTo)
      )
        this.pending.delete(m.replyTo ?? '');
      // the server's chess state goes to everyone without replyTo: a chess op is done only when the state shows it
      // (a move: the game is past its ply; anything: the game is over or gone)
      if (m.type === 'chess')
        for (const [id, p] of this.pending) {
          if (p.type !== 'chess') continue;
          const g = m.game,
            a = p.action;
          const over = !g || g.status !== 'playing';
          const other = 'game' in a && a.game !== undefined && a.game !== g?.id; // for a game that's gone
          if (over || other || ((a.op === 'move' || a.op === 'npcMove') && g.moves.length > a.ply))
            this.pending.delete(id);
        }
      if (m.type === 'refresh') {
        this.stopped = true;
        this.h.status('refresh');
      }
      this.h.message(m);
    };
    ws.onclose = (e) => {
      clearInterval(this.heartbeat);
      if (this.stopped) return;
      if (e.code === CLOSE_LEFT) {
        // banned: "this settler has left the hollow", on every connection after too, so stop trying
        this.stopped = true;
        this.h.status('left');
        return;
      }
      if (e.code === CLOSE_ADULTS_ONLY) {
        this.stopped = true;
        this.h.status('adults');
        return;
      }
      if (e.code === CLOSE_REBORN) {
        // a new person: nothing of the old life's stream or unanswered messages carries over
        this.seqAck = 0;
        this.attempt = 0;
        this.pending.clear();
        this.connect();
        return;
      }
      // Exponential backoff with full jitter, capped at 15 s.
      const delay = Math.random() * Math.min(15_000, 500 * 2 ** this.attempt++);
      this.h.status('reconnecting');
      setTimeout(() => this.connect(), delay);
    };
  }

  /** Throttled to MOVE_SEND_HZ; extra calls in between are dropped (the next one carries the latest pose). */
  move(x: number, y: number, z: number, rotY: number, nowMs: number): void {
    if (nowMs - this.lastMoveAt < 1000 / MOVE_SEND_HZ) return;
    this.lastMoveAt = nowMs;
    this.raw({ type: 'move', x, y, z, rotY });
  }

  talk(npcId: string, text: string): string {
    const msgId = crypto.randomUUID();
    const m = { type: 'talk' as const, npcId, text };
    this.pending.set(msgId, m);
    this.raw(m, msgId);
    return msgId;
  }

  /** A survival action (eat, drop, pantry). Answered by `survival` or `error` with this msgId; retried until then. */
  act(action: Extract<ClientMessage, { type: 'act' }>['action']): string {
    const msgId = crypto.randomUUID();
    const m = { type: 'act' as const, action };
    this.pending.set(msgId, m);
    this.raw(m, msgId);
    return msgId;
  }

  /** The first session (shared/lessons.ts): something only the screen knows. Not retried; the server asks again by
   *  waiting for the next one. */
  lessonReport(step: string, what: Extract<ClientMessage, { type: 'lessonReport' }>['what']): void {
    this.raw({ type: 'lessonReport', step, what });
  }
  lessonSkip(): void {
    this.raw({ type: 'lessonSkip' });
  }
  /** A → Offer: give an NPC what they asked for. A → Take mushrooms together. Both only ask: pressed again if lost. */
  offer(npcId: string, item: string): void {
    this.raw({ type: 'offer', npcId, item });
  }
  together(npcId: string): void {
    this.raw({ type: 'together', npcId });
  }

  /** "What is this?": show Hank a mushroom you carry (by item id). Answered by his `npcSay` (replyTo), or an error. */
  ask(itemId: string): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'ask', npcId: 'hank', itemId }, msgId);
    return msgId;
  }

  /** Voice: push to talk went down or up (only counts once joined), and blocking or unblocking someone's voice. */
  voiceTalk(talking: boolean): void {
    this.raw({ type: 'voiceTalk', talking });
  }
  voiceBlock(playerId: string, blocked: boolean): void {
    this.raw({ type: 'voiceBlock', playerId, blocked });
  }

  /** Report a player to the wishing well (specs/trials.md §2). Answered by `reportDone` or `error report_refused`;
   *  retried with the same msgId after a reconnect. */
  report(playerId: string, reason: string): string {
    const msgId = crypto.randomUUID();
    const m = { type: 'report' as const, playerId, reason };
    this.pending.set(msgId, m);
    this.raw(m, msgId);
    return msgId;
  }

  /** Between lives: the new person from settler creation. Not retried after a reconnect: a second one would only be
   *  refused (`not_between`) once the first has made the new life. */
  rebirth(settler: unknown): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'rebirth', settler }, msgId);
    return msgId;
  }
  /** A new account's first settler (welcome said `needsSettler`). Retries are safe (msgId). */
  settle(settler: unknown): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'settle', settler }, msgId);
    return msgId;
  }

  /** Delete my account (backend.md §20.10): `confirm` is the living settler's name, or "DELETE" between lives. Not
   *  retried: a lost one is pressed again, and the screen says nothing changed. */
  deleteAccount(confirm: string): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'deleteAccount', confirm }, msgId);
    return msgId;
  }

  /** Your journal (arcs.md §6.1, J1): save a draft (a new page without entryId), or delete a page. A save carries
   *  the whole text, so a retry after a reconnect (same msgId) changes nothing twice. */
  journalSave(d: { entryId?: string; title: string; body: string; promptId?: string }): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'journalSave', ...d }, msgId);
    return msgId;
  }
  journalDelete(entryId: string): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'journalDelete', entryId }, msgId);
    return msgId;
  }

  /** The deal card (#245). agree and settle bind, so they're retried with the same msgId after a reconnect (applied
   *  once); offer and wares only ask, so a lost one is simply asked again. */
  deal(action: Extract<ClientMessage, { type: 'deal' }>['action']): string {
    const msgId = crypto.randomUUID();
    const m = { type: 'deal' as const, action };
    if (action.type === 'agree' || action.type === 'settle') this.pending.set(msgId, m);
    this.raw(m, msgId);
    return msgId;
  }

  /** Chess (docs/design/chess.md). A move binds, so it's retried with the same msgId after a reconnect (the server
   *  applies it once; `ply` makes a stale one refused, not misapplied); the rest only ask. */
  chess(action: Extract<ClientMessage, { type: 'chess' }>['action']): string {
    const msgId = crypto.randomUUID();
    const m = { type: 'chess' as const, action };
    if (action.op === 'move' || action.op === 'npcMove' || action.op === 'resign') this.pending.set(msgId, m);
    this.raw(m, msgId);
    return msgId;
  }

  /** "Still typing to this NPC" keeps the conversation open; throttled here (src/net/typing.ts), so call it freely. */
  typing(npcId: string, nowMs: number): void {
    if (this.typingThrottle.shouldSend(npcId, nowMs)) this.raw({ type: 'typing', npcId });
  }

  /** Chat to other players (multiplayer.md §12), or a whisper to one (`to`). Not retried: a lost line is re-typed,
   *  never sent twice. */
  chat(text: string, to?: string): string {
    const msgId = crypto.randomUUID();
    // a whisper goes to one player (their id), at any distance (Azia, 2026-12-16)
    this.raw(to ? { type: 'chat', text, mode: 'whisper', to } : { type: 'chat', text }, msgId);
    return msgId;
  }

  /** Admin only (the Well-keeper). Not retried: each one is a paid AI call. */
  adminSay(text: string): string {
    const msgId = crypto.randomUUID();
    this.raw({ type: 'adminSay', text }, msgId);
    return msgId;
  }

  adminConfirm(actionId: string, accept: boolean): void {
    this.raw({ type: 'adminConfirm', actionId, accept });
  }

  close(): void {
    this.stopped = true;
    this.ws?.close();
  }

  private raw(m: Outgoing, msgId: string = crypto.randomUUID()): void {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ ...m, v: PROTOCOL_VERSION, msgId, seqAck: this.seqAck }));
  }
}

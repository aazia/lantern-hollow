// The one shared chess game on the two linked boards (docs/design/chess.md; Azia's rules, the PM's decisions).
// Server authority: every move is checked here with the same chess.js the client vendors (src/sim/chess-game.ts);
// an NPC's move is computed in the seated player's browser and checked like any other. Everything is in SQLite
// (migration 28), so a restart loses nothing; the one-game lock is a check inside a transaction.
//
// An NPC playing is busy for conversation, but that is derived (the game row names it AND its errand is walking or
// seated), never the conversation's busy_with: the bedside can take the NPC away at once, and the tick then ends the
// game as 'npc_left'.
import type { ChessFailure, ChessGame, ChessOp, ChessWho } from '../../shared/chess.ts';
import type { ServerPayload } from '../../shared/messages.ts';
import {
  boardAt,
  BOARD_IDS,
  type BoardId,
  CHESS_BOARDS,
  seatPose,
  type Side,
} from '../../src/sim/chess-boards.ts';
import { type EndReason, fenOf, other, sideToMove, tryMove } from '../../src/sim/chess-game.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import type { Clock } from '../../src/sim/clock.ts';
import type { Sql } from '../sql.ts';

const C = SIM_CONFIG.chess;
type Seat = ChessWho & { board: BoardId };
type Level = NonNullable<ChessGame['level']>;

interface GameRow {
  id: string;
  white: string;
  black: string;
  moves: string;
  status: ChessGame['status'];
  result: ChessGame['result'] | null;
  reason: EndReason | null;
  level: Level | null;
  coming_npc: string | null;
  coming_since: number | null;
  turn_since: number;
  started_at: number;
  ended_at: number | null;
}
interface SeatRow {
  player_id: string;
  board: BoardId;
  waiting: number;
  since: number;
  announced_at: number | null;
}

/** What chess needs from the town: who is where, the NPC errands (backend2's), and the wire. */
export interface ChessDeps {
  sql: Sql;
  clock: Clock;
  rng: { next(): number };
  /** An online player's position and name. */
  player(playerId: string): { x: number; z: number; name: string } | undefined;
  nearestFreeNpc(
    at: { x: number; z: number },
    skip?: ReadonlySet<string>,
  ): { npcId: string; distM: number; etaMs: number } | null;
  sendNpc(
    npcId: string,
    seat: { x: number; z: number },
    faceTo: { x: number; z: number },
  ): { arriveAt: number };
  errandOf(npcId: string): { state: 'walking' | 'seated' | 'home' } | undefined;
  releaseNpc(npcId: string): void;
  /** To everyone (reliable, so a reconnect catches up). */
  all(payload: ServerPayload): void;
  /** To one player, now. */
  one(playerId: string, payload: ServerPayload): void;
  log?(e: Record<string, unknown>): void;
}

export type ChessResult = { ok: true } | { ok: false; reason: ChessFailure };
const ok: ChessResult = { ok: true };
const no = (reason: ChessFailure): ChessResult => ({ ok: false, reason });

export class ChessTable {
  constructor(private readonly d: ChessDeps) {}

  // ---- reading --------------------------------------------------------------------------------------------------

  private playing(): GameRow | undefined {
    return this.d.sql.one<GameRow>("SELECT * FROM chess_games WHERE status = 'playing' LIMIT 1");
  }

  /** The game on the boards: the one playing, else the last one for a while after it ended. */
  private shown(now: number): GameRow | undefined {
    return (
      this.playing() ??
      this.d.sql.one<GameRow>(
        "SELECT * FROM chess_games WHERE status != 'playing' AND ended_at >= ? ORDER BY ended_at DESC LIMIT 1",
        now - C.lingerMs,
      )
    );
  }

  private seat(playerId: string): SeatRow | undefined {
    return this.d.sql.one<SeatRow>('SELECT * FROM chess_seats WHERE player_id = ?', playerId);
  }

  private static sides(g: GameRow): { w: Seat; b: Seat } {
    return { w: JSON.parse(g.white) as Seat, b: JSON.parse(g.black) as Seat };
  }

  private static sideOf(g: GameRow, playerId: string): Side | null {
    const s = ChessTable.sides(g);
    if (s.w.kind === 'player' && s.w.id === playerId) return 'w';
    if (s.b.kind === 'player' && s.b.id === playerId) return 'b';
    return null;
  }

  private static npcOf(g: GameRow): { id: string; side: Side; board: BoardId } | null {
    const s = ChessTable.sides(g);
    if (s.w.kind === 'npc') return { id: s.w.id, side: 'w', board: s.w.board };
    if (s.b.kind === 'npc') return { id: s.b.id, side: 'b', board: s.b.board };
    return null;
  }

  /** Is this NPC busy with chess (seated at a board, or walking to one, for the game now playing)? */
  npcBusy(npcId: string): boolean {
    const g = this.playing();
    const n = g && ChessTable.npcOf(g);
    if (!n || n.id !== npcId) return false;
    const e = this.d.errandOf(npcId)?.state;
    return e === 'walking' || e === 'seated';
  }

  /** The NPC in the game now, if any (matching skips it). */
  private gameNpcs(): Set<string> {
    const g = this.playing();
    const n = g && ChessTable.npcOf(g);
    return new Set(n ? [n.id] : []);
  }

  view(playerId: string | null, now = this.d.clock.now()): Extract<ServerPayload, { type: 'chess' }> {
    const g = this.shown(now);
    const waiter = this.d.sql.one<SeatRow>(
      'SELECT * FROM chess_seats WHERE waiting = 1 ORDER BY since LIMIT 1',
    );
    const mine = playerId ? this.seat(playerId) : undefined;
    return {
      type: 'chess',
      game: g ? ChessTable.wire(g) : null,
      waiting: waiter ? { board: waiter.board, name: this.nameOf(waiter.player_id) } : null,
      ...(mine && { seated: { board: mine.board } }),
    };
  }

  private nameOf(playerId: string): string {
    return (
      this.d.player(playerId)?.name ??
      this.d.sql.one<{ name: string }>('SELECT name FROM players WHERE id = ?', playerId)?.name ??
      'Someone'
    );
  }

  private static wire(g: GameRow): ChessGame {
    const moves = JSON.parse(g.moves) as string[];
    const s = ChessTable.sides(g);
    return {
      id: g.id,
      white: s.w,
      black: s.b,
      fen: fenOf(moves),
      last: moves.at(-1) ?? null,
      moves,
      status: g.status,
      ...(g.result && { result: g.result }),
      ...(g.reason && { reason: g.reason }),
      ...(g.level && { level: g.level }),
      ...(g.coming_npc && { comingNpc: g.coming_npc }),
      turnSince: g.turn_since,
    };
  }

  /** Tell everyone (and each seated player their own seat). */
  private changed(now: number): void {
    this.d.all(this.view(null, now));
    for (const s of this.d.sql.all<SeatRow>('SELECT * FROM chess_seats'))
      if (this.d.player(s.player_id)) this.d.one(s.player_id, this.view(s.player_id, now));
  }

  // ---- what players do ------------------------------------------------------------------------------------------

  /** One chess action. The caller checks msgId (retries are no-ops). */
  act(playerId: string, op: ChessOp): ChessResult {
    const now = this.d.clock.now();
    const r = this.d.sql.tx(() => this.apply(playerId, op, now));
    if (r.ok) this.changed(now);
    return r;
  }

  private apply(playerId: string, op: ChessOp, now: number): ChessResult {
    const me = this.d.player(playerId);
    if (!me) return no('not_seated');
    const g = this.playing();
    // An op for a game that isn't the one playing now (it ended while you were away): never applied to another.
    if ('game' in op && op.game !== undefined && op.game !== g?.id) return no(g ? 'stale' : 'no_game');
    switch (op.op) {
      case 'sit': {
        if (boardAt(me.x, me.z) !== op.board) return no('too_far');
        if (g) return ok; // a game is on: you watch it (or you're back at your own)
        const waiter = this.d.sql.one<SeatRow>(
          'SELECT * FROM chess_seats WHERE waiting = 1 AND player_id != ? ORDER BY since LIMIT 1',
          playerId,
        );
        if (waiter) {
          // Matching 1: play whoever is waiting; each plays from the board they sat at. Colours at random.
          const them: Seat = {
            kind: 'player',
            id: waiter.player_id,
            name: this.nameOf(waiter.player_id),
            board: waiter.board,
          };
          const you: Seat = { kind: 'player', id: playerId, name: me.name, board: op.board };
          const [w, b] = this.d.rng.next() < 0.5 ? [you, them] : [them, you];
          this.d.sql.run('DELETE FROM chess_seats WHERE player_id IN (?, ?)', playerId, waiter.player_id);
          this.start(w, b, null, null, now);
          return ok;
        }
        this.d.sql.run(
          `INSERT INTO chess_seats (player_id, board, waiting, since) VALUES (?, ?, 0, ?)
           ON CONFLICT (player_id) DO UPDATE SET board = excluded.board, waiting = 0, since = excluded.since`,
          playerId,
          op.board,
          now,
        );
        return ok;
      }
      case 'choose': {
        const s = this.seat(playerId);
        if (!s) return no('not_seated');
        if (g) return no('busy');
        const npc = this.pickNpc(s.board);
        if (!npc) return no('busy');
        // Against an NPC the settler plays white (chess.md); the NPC sits at its own colour's seat.
        const npcSide: Side = 'b';
        this.d.sendNpc(npc.id, seatPose(npc.board, npcSide), CHESS_BOARDS.boards[npc.board]);
        this.d.sql.run('DELETE FROM chess_seats WHERE player_id = ?', playerId);
        const you: Seat = { kind: 'player', id: playerId, name: me.name, board: s.board };
        const them: Seat = { kind: 'npc', id: npc.id, board: npc.board };
        const [w, b] = npcSide === 'b' ? [you, them] : [them, you];
        this.start(w, b, op.level, npc.id, now);
        return ok;
      }
      case 'wait': {
        const s = this.seat(playerId);
        if (!s) return no('not_seated');
        if (g) return no('busy');
        const announce = s.announced_at === null || now - s.announced_at >= C.announceEveryMs;
        this.d.sql.run(
          'UPDATE chess_seats SET waiting = 1, announced_at = ? WHERE player_id = ?',
          announce ? now : s.announced_at,
          playerId,
        );
        if (announce) this.d.all({ type: 'chessWaiting', board: s.board, name: me.name });
        return ok;
      }
      case 'stopWaiting': {
        const s = this.seat(playerId);
        if (!s?.waiting) return no('not_waiting');
        this.d.sql.run('UPDATE chess_seats SET waiting = 0 WHERE player_id = ?', playerId);
        return ok;
      }
      case 'move':
      case 'npcMove': {
        if (!g) return no('no_game');
        const mine = ChessTable.sideOf(g, playerId);
        if (!mine) return no('not_seated');
        let side: Side = mine;
        if (op.op === 'npcMove') {
          const n = ChessTable.npcOf(g);
          if (!n || n.side !== other(mine)) return no('not_your_turn');
          side = n.side;
        }
        const r = tryMove(JSON.parse(g.moves) as string[], side, op.uci, op.ply);
        if (!r.ok) return no(r.reason);
        this.d.sql.run(
          'UPDATE chess_games SET moves = ?, turn_since = ? WHERE id = ?',
          JSON.stringify(r.moves),
          now,
          g.id,
        );
        if (r.end)
          this.end(
            g.id,
            r.end.reason === 'mate' ? (r.end.winner === 'w' ? 'white' : 'black') : 'draw',
            r.end.reason,
            now,
          );
        return ok;
      }
      case 'claim': {
        if (!g) return no('no_game');
        const mine = ChessTable.sideOf(g, playerId);
        if (!mine) return no('not_seated');
        // Only against a player: an NPC's moves come from your own browser, so there's nothing to claim from it.
        if (ChessTable.npcOf(g)) return no('not_your_turn');
        const moves = JSON.parse(g.moves) as string[];
        if (sideToMove(moves) === mine) return no('not_your_turn');
        if (now - g.turn_since < C.claimMs) return no('too_early');
        this.end(g.id, mine === 'w' ? 'white' : 'black', 'timeout', now);
        return ok;
      }
      case 'resign': {
        if (!g) return no('no_game');
        const mine = ChessTable.sideOf(g, playerId);
        if (!mine) return no('not_seated');
        this.end(g.id, mine === 'w' ? 'black' : 'white', 'resign', now);
        return ok;
      }
      case 'stand': {
        this.d.sql.run('DELETE FROM chess_seats WHERE player_id = ?', playerId);
        const mine = g && ChessTable.sideOf(g, playerId);
        if (g && mine) this.leaveGame(g, mine, 'left', now);
        return ok;
      }
    }
  }

  /** Someone leaves a game they're in: before any move it's off; after, the other side wins. */
  private leaveGame(g: GameRow, side: Side, reason: 'left' | 'gone', now: number): void {
    const started = (JSON.parse(g.moves) as string[]).length > 0;
    if (started && reason === 'left') this.end(g.id, side === 'w' ? 'black' : 'white', reason, now);
    else this.end(g.id, null, reason, now);
  }

  /**
   * Matching 2 and 3: an NPC near this board plays here; else the free NPC nearest either board walks to its nearer
   * board, if it can get there in time.
   */
  private pickNpc(board: BoardId): { id: string; board: BoardId } | null {
    const skip = this.gameNpcs();
    const here = this.d.nearestFreeNpc(CHESS_BOARDS.boards[board], skip);
    if (here && here.distM <= CHESS_BOARDS.npcNear) return { id: here.npcId, board };
    let best: { id: string; board: BoardId; distM: number } | null = null;
    for (const b of BOARD_IDS) {
      const n = this.d.nearestFreeNpc(CHESS_BOARDS.boards[b], skip);
      if (n && n.etaMs <= C.arriveMs && (!best || n.distM < best.distM))
        best = { id: n.npcId, board: b, distM: n.distM };
    }
    return best && { id: best.id, board: best.board };
  }

  private start(w: Seat, b: Seat, level: Level | null, coming: string | null, now: number): void {
    const id = `cg_${now.toString(36)}${Math.floor(this.d.rng.next() * 2 ** 30).toString(36)}`;
    this.d.sql.run(
      `INSERT INTO chess_games (id, white, black, status, level, coming_npc, coming_since, turn_since, started_at)
       VALUES (?, ?, ?, 'playing', ?, ?, ?, ?, ?)`,
      id,
      JSON.stringify(w),
      JSON.stringify(b),
      level,
      coming,
      coming ? now : null,
      now,
      now,
    );
    this.d.log?.({ ev: 'chess_start', game: id, white: w.id, black: b.id, level });
  }

  private end(id: string, result: 'white' | 'black' | 'draw' | null, reason: EndReason, now: number): void {
    const g = this.d.sql.one<GameRow>('SELECT * FROM chess_games WHERE id = ?', id);
    if (!g || g.status !== 'playing') return;
    const status = result === null ? 'abandoned' : result === 'draw' ? 'drawn' : 'won';
    this.d.sql.run(
      'UPDATE chess_games SET status = ?, result = ?, reason = ?, coming_npc = NULL, ended_at = ? WHERE id = ?',
      status,
      result,
      reason,
      now,
      id,
    );
    const n = ChessTable.npcOf(g);
    if (n) this.d.releaseNpc(n.id);
    for (const s of Object.values(ChessTable.sides(g)))
      if (s.kind === 'player') this.d.sql.run('DELETE FROM chess_away WHERE player_id = ?', s.id);
    this.d.log?.({ ev: 'chess_end', game: id, status, result, reason });
  }

  // ---- time and connections -------------------------------------------------------------------------------------

  /** A player's last socket closed: hold their seat or game for the grace period. */
  away(playerId: string): void {
    const now = this.d.clock.now();
    const g = this.playing();
    if (this.seat(playerId) || (g && ChessTable.sideOf(g, playerId)))
      this.d.sql.run('INSERT OR REPLACE INTO chess_away (player_id, since) VALUES (?, ?)', playerId, now);
  }

  /** A player is back: their seat or game is theirs again; send them where things stand. */
  back(playerId: string): void {
    this.d.sql.run('DELETE FROM chess_away WHERE player_id = ?', playerId);
    this.d.one(playerId, this.view(playerId));
  }

  /** On each sim tick: timeouts, the grace period, and the NPC's walk. */
  tick(): void {
    const now = this.d.clock.now();
    let changed = false;
    const g = this.playing();
    if (g) {
      const n = ChessTable.npcOf(g);
      const e = n && this.d.errandOf(n.id)?.state;
      if (n && g.coming_npc) {
        if (e === 'seated') {
          this.d.sql.run('UPDATE chess_games SET coming_npc = NULL WHERE id = ?', g.id);
          changed = true;
        } else if (e !== 'walking' || now - (g.coming_since ?? now) > C.arriveMs) {
          this.end(g.id, null, 'npc_left', now);
          changed = true;
        }
      } else if (n && e !== 'seated') {
        this.end(g.id, null, 'npc_left', now); // taken away (the bedside wins over chess)
        changed = true;
      } else if (n && now - g.turn_since > C.npcIdleMs) {
        this.end(g.id, null, 'timeout', now);
        changed = true;
      }
    }
    const gone = this.d.sql.all<{ player_id: string }>(
      'SELECT player_id FROM chess_away WHERE since <= ?',
      now - C.graceMs,
    );
    for (const { player_id } of gone) {
      this.d.sql.run('DELETE FROM chess_away WHERE player_id = ?', player_id);
      this.d.sql.run('DELETE FROM chess_seats WHERE player_id = ?', player_id);
      const p = this.playing();
      const side = p && ChessTable.sideOf(p, player_id);
      if (p && side) this.leaveGame(p, side, 'gone', now);
      changed = true;
    }
    if (changed) this.changed(now);
  }
}

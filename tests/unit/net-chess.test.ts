// Chess ops that bind (move, npcMove, resign) are resent after a reconnect until the server's chess state shows them
// applied (backend1): an unrelated chess change in between doesn't count.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NetClient } from '../../src/net/client.ts';

class FakeSocket {
  static all: FakeSocket[] = [];
  static OPEN = 1;
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: ((e: { code: number; reason: string }) => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  sent: string[] = [];
  send(d: string): void {
    this.sent.push(d);
  }
  close(): void {}
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const ME = { kind: 'player', id: 'p1', name: 'Mira', board: 'heartwood' };
const HANK = { kind: 'npc', id: 'hank', board: 'heartwood' };
let seq = 0;
const chess = (moves: string[], status = 'playing', id = 'g') => ({
  type: 'chess',
  v: 1,
  seq: ++seq,
  waiting: null,
  game: {
    id,
    white: ME,
    black: HANK,
    fen: START,
    last: null,
    moves,
    status,
    level: 'easy',
    turnSince: 0,
  },
});

describe('chess retries', () => {
  beforeEach(() => {
    FakeSocket.all = [];
    seq = 0;
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeSocket);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const open = (): FakeSocket => {
    const s = FakeSocket.all.at(-1) as FakeSocket;
    s.readyState = 1;
    s.onopen?.();
    return s;
  };
  const reconnect = (s: FakeSocket): FakeSocket => {
    s.onclose?.({ code: 1006, reason: '' });
    vi.advanceTimersByTime(60_000);
    return open();
  };
  const moves = (s: FakeSocket) =>
    s.sent
      .map((d) => JSON.parse(d) as { type: string; action?: { op: string } })
      .filter((m) => m.type === 'chess');

  it('a move survives an unrelated chess change and a dropped socket; once applied, it is not resent', () => {
    const c = new NetClient('ws://x/ws', 'Mira', { message: () => {}, status: () => {} });
    c.connect();
    const a = open();
    c.chess({ op: 'move', uci: 'e2e4', ply: 0, game: 'g' });
    a.onmessage?.({ data: JSON.stringify(chess([])) }); // someone sat down to watch: not your move yet
    const b = reconnect(a);
    expect(moves(b).map((m) => m.action?.op)).toEqual(['move']); // resent, same msgId
    b.onmessage?.({ data: JSON.stringify(chess(['e2e4'])) }); // applied
    const d = reconnect(b);
    expect(moves(d)).toEqual([]);
  });

  it('resign clears when the game is over; a sit is never resent', () => {
    const c = new NetClient('ws://x/ws', 'Mira', { message: () => {}, status: () => {} });
    c.connect();
    const a = open();
    c.chess({ op: 'sit', board: 'heartwood' });
    c.chess({ op: 'resign', game: 'g' });
    a.onmessage?.({ data: JSON.stringify(chess([])) });
    const b = reconnect(a);
    expect(moves(b).map((m) => m.action?.op)).toEqual(['resign']);
    b.onmessage?.({ data: JSON.stringify(chess([], 'won')) });
    expect(moves(reconnect(b))).toEqual([]);
  });

  it("a move for a game that ended while you were away is dropped once the new game's state arrives", () => {
    const c = new NetClient('ws://x/ws', 'Mira', { message: () => {}, status: () => {} });
    c.connect();
    const a = open();
    c.chess({ op: 'move', uci: 'e2e4', ply: 0, game: 'g' });
    const b = reconnect(a);
    // resent at once, naming its game (the server refuses it 'stale' if that game is gone)
    expect(moves(b).map((m) => (m.action as { game?: string }).game)).toEqual(['g']);
    b.onmessage?.({ data: JSON.stringify(chess([], 'playing', 'g2')) }); // a new game, still at ply 0
    expect(moves(reconnect(b))).toEqual([]);
  });
});

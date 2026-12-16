// A banned settler's socket closes with 4003 (backend1's #226): the client stops reconnecting and says so.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE_LEFT, CLOSE_REBORN, NetClient } from '../../src/net/client.ts';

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

describe('closing', () => {
  beforeEach(() => {
    FakeSocket.all = [];
    vi.useFakeTimers();
    vi.stubGlobal('WebSocket', FakeSocket);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it(`a close with ${CLOSE_LEFT} stops for good and reports 'left'`, () => {
    const seen: string[] = [];
    const c = new NetClient('ws://x/ws', 'Mira', { message: () => {}, status: (s) => seen.push(s) });
    c.connect();
    FakeSocket.all[0]?.onclose?.({ code: CLOSE_LEFT, reason: 'this settler has left the hollow' });
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all.length).toBe(1);
    expect(seen.at(-1)).toBe('left');
  });

  it('any other close reconnects', () => {
    const c = new NetClient('ws://x/ws', 'Mira', { message: () => {}, status: () => {} });
    c.connect();
    FakeSocket.all[0]?.onclose?.({ code: 1006, reason: '' });
    vi.advanceTimersByTime(60_000);
    expect(FakeSocket.all.length).toBeGreaterThan(1);
  });

  it(`a close with ${CLOSE_REBORN} (a new life) reconnects at once, and the old life's stream doesn't carry over`, () => {
    const got: string[] = [];
    const c = new NetClient('ws://x/ws', 'Mira', { message: (m) => got.push(m.type), status: () => {} });
    c.connect();
    const a = FakeSocket.all[0] as FakeSocket;
    a.readyState = 1;
    a.onopen?.();
    // the old life got as far as seq 40
    a.onmessage?.({ data: JSON.stringify({ type: 'notice', v: 1, seq: 40, from: 'x', text: 'old' }) });
    c.rebirth({ name: 'Wren' });
    expect(a.sent.some((d) => JSON.parse(d).type === 'rebirth')).toBe(true);
    a.onclose?.({ code: CLOSE_REBORN, reason: 'a new life' });
    expect(FakeSocket.all.length).toBe(2); // no backoff
    const b = FakeSocket.all[1] as FakeSocket;
    b.readyState = 1;
    b.onopen?.();
    // nothing resent: not the rebirth, which the server already took
    expect(b.sent.map((d) => JSON.parse(d).type)).toEqual(['hello']);
    // the new life's stream starts again from 1, and isn't dropped as a duplicate
    b.onmessage?.({ data: JSON.stringify({ type: 'notice', v: 1, seq: 1, from: 'x', text: 'new' }) });
    expect(got).toEqual(['notice', 'notice']);
  });
});

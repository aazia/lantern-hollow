// A banned settler's socket closes with 4003 (backend1's #226): the client stops reconnecting and says so.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOSE_LEFT, NetClient } from '../../src/net/client.ts';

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
  send(): void {}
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
});

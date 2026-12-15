import { describe, expect, it } from 'vitest';
import { ClientMessage, ServerMessage } from '../../shared/messages.ts';

const env = { v: 1, msgId: 'abcdefgh-1', seqAck: 0 };

describe('message schemas', () => {
  it('accepts valid client messages', () => {
    expect(ClientMessage.safeParse({ type: 'move', ...env, x: 1, y: 0, z: 2, rotY: 0.5 }).success).toBe(true);
    expect(
      ClientMessage.safeParse({ type: 'talk', ...env, npcId: 'lamplighter', text: 'hello' }).success,
    ).toBe(true);
  });
  it('rejects malformed ones', () => {
    expect(ClientMessage.safeParse({ type: 'move', ...env, x: Infinity, y: 0, z: 0, rotY: 0 }).success).toBe(
      false,
    );
    expect(ClientMessage.safeParse({ type: 'talk', ...env, npcId: 'x', text: 'a'.repeat(501) }).success).toBe(
      false,
    );
    expect(ClientMessage.safeParse({ type: 'teleport', ...env }).success).toBe(false);
    expect(ClientMessage.safeParse({ type: 'ping', v: 1, msgId: 'short', seqAck: 0 }).success).toBe(false);
  });
  it('server messages round-trip', () => {
    const m = {
      type: 'npcSay',
      v: 1,
      seq: 4,
      npcId: 'n',
      toPlayerId: 'p',
      replyTo: 'm',
      text: 'hi',
      fallback: false,
      care: false,
    };
    expect(ServerMessage.parse(m)).toEqual(m);
  });
});

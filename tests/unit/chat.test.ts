// Player chat through the town (multiplayer.md §12): to everyone, with where it was said; a retried msgId once.
import { describe, it, expect } from 'vitest';
import { makeTown, reply } from './harness.ts';
import type { ServerMessage } from '../../shared/messages.ts';

const ok = async () => reply({ say: 'hm', concern: false });
const chats = (sent: { to: string | null; m: ServerMessage }[]) =>
  sent.filter((s) => s.m.type === 'chat') as {
    to: string | null;
    m: Extract<ServerMessage, { type: 'chat' }>;
  }[];

describe('player chat', () => {
  it('goes to everyone (the chat log), with the speaker and where they stood', () => {
    const t = makeTown({ script: ok });
    const kip = t.joinAt('Kip', { x: 3, z: -4 });
    t.joinAt('Wren', { x: 40, z: 40 });
    t.core.chat(kip, { type: 'chat', v: 1, msgId: 'chat-msg-01', seqAck: 0, text: 'anyone seen the frog?' });
    const c = chats(t.sent);
    expect(c).toHaveLength(1);
    expect(c[0]!.to).toBeNull(); // broadcast, including the speaker (their own echo)
    expect(c[0]!.m).toMatchObject({
      fromId: kip,
      fromName: 'Kip',
      mode: 'say',
      text: 'anyone seen the frog?',
      x: 3,
      z: -4,
    });
    expect(c[0]!.m.seq).toBeGreaterThan(0); // reliable: replayed on reconnect
  });

  it('a retried message (same msgId) is sent once', () => {
    const t = makeTown({ script: ok });
    const kip = t.join('Kip');
    const m = { type: 'chat' as const, v: 1, msgId: 'chat-msg-02', seqAck: 0, text: 'hello' };
    t.core.chat(kip, m);
    t.core.chat(kip, m);
    expect(chats(t.sent)).toHaveLength(1);
  });

  it('from someone not in the town: nothing', () => {
    const t = makeTown({ script: ok });
    t.core.chat('nobody', { type: 'chat', v: 1, msgId: 'chat-msg-03', seqAck: 0, text: 'hi' });
    expect(chats(t.sent)).toHaveLength(0);
  });
});

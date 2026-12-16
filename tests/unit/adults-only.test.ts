// Adults only (Azia, 2026-12-16): a new account needs the player's "I'm 18 or older" (asked by the client before it
// connects); without it nothing is stored. Everyone in the hollow is an adult, and everyone may whisper (`/w`,
// heard only within WORLD.whisperM).
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { WORLD } from '../../shared/world.ts';
import { makeTown, reply } from './harness.ts';

const town = () => makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
const players = (t: ReturnType<typeof town>) =>
  t.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM players')?.n ?? 0;

describe('adults only', () => {
  it('a new account without the adult answer is refused, and nothing is stored', () => {
    const t = town();
    expect(t.core.connect('young@test', 'Young', false)).toEqual({ refused: 'adults_only' });
    expect(players(t)).toBe(0);
    const c = t.core.connect('kip@test', 'Kip', true);
    expect('playerId' in c).toBe(true);
    expect(players(t)).toBe(1);
  });

  it('an existing account comes back without being asked again (every account is an adult)', () => {
    const t = town();
    const kip = t.join('Kip');
    const again = t.core.connect('Kip@test', 'Kip', false);
    expect(again).toEqual(expect.objectContaining({ playerId: kip }));
  });

  it('everyone may whisper: the welcome says so', () => {
    const t = town();
    const kip = t.join('Kip');
    const w = t.sent.filter((s) => s.to === kip && s.m.type === 'welcome').at(-1)?.m as Extract<
      ServerMessage,
      { type: 'welcome' }
    >;
    expect(w.you?.canWhisper).toBe(true);
  });
});

describe('chat', () => {
  const chat = (t: ReturnType<typeof town>, id: string, text: string, mode?: 'say' | 'whisper') =>
    t.core.chat(id, {
      type: 'chat',
      v: 1,
      msgId: `c-${Math.random().toString(36).slice(2, 10)}`,
      seqAck: 0,
      text,
      mode,
    });
  const heard = (t: ReturnType<typeof town>, text: string) =>
    t.sent.filter((s) => s.m.type === 'chat' && 'text' in s.m && s.m.text === text).map((s) => s.to);

  it('a whisper reaches only those within whisperM (and the speaker); saying reaches everyone', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 60, z: 40 });
    const wren = t.joinAt('Wren', { x: 60 + WORLD.whisperM - 0.5, z: 40 });
    const pip = t.joinAt('Pip', { x: 60 + WORLD.whisperM + 1, z: 40 });
    chat(t, kip, 'psst, over here', 'whisper');
    expect(heard(t, 'psst, over here').sort()).toEqual([kip, wren].sort());
    expect(heard(t, 'psst, over here')).not.toContain(pip);
    const line = t.sent.find((s) => s.m.type === 'chat' && s.to === wren)?.m;
    expect(line).toEqual(expect.objectContaining({ mode: 'whisper', fromName: 'Kip' }));
    chat(t, kip, 'hello all');
    expect(heard(t, 'hello all')).toEqual([null]); // broadcast, as before
  });
});

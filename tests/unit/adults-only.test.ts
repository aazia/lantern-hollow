// Adults only (Azia, 2026-12-16): a new account needs the player's "I'm 18 or older" (asked by the client before it
// connects); without it nothing is stored. Everyone in the hollow is an adult, and everyone may whisper (`/w name`:
// private and addressed; NPCs close to either of them may overhear).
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
  const chat = (
    t: ReturnType<typeof town>,
    id: string,
    text: string,
    mode?: 'say' | 'whisper',
    to?: string,
  ) =>
    t.core.chat(id, {
      type: 'chat',
      v: 1,
      msgId: `c-${Math.random().toString(36).slice(2, 10)}`,
      seqAck: 0,
      text,
      mode,
      ...(to ? { to } : {}),
    });
  const heard = (t: ReturnType<typeof town>, text: string) =>
    t.sent.filter((s) => s.m.type === 'chat' && 'text' in s.m && s.m.text === text).map((s) => s.to);
  const refused = (t: ReturnType<typeof town>, id: string) =>
    t.sent
      .filter((s) => s.to === id && s.m.type === 'error' && s.m.code === 'whisper_refused')
      .map((s) => s.m);
  const overheard = (t: ReturnType<typeof town>) =>
    t.sql.all<{ npc_id: string; text: string; taint: number; about_player: string }>(
      "SELECT npc_id, text, taint, about_player FROM npc_memories WHERE kind = 'overheard'",
    );

  it('a whisper reaches only the named player, at any distance, plus the echo; nobody else, however close', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 60, z: 40 });
    const pip = t.joinAt('Pip', { x: 60.5, z: 40 }); // right beside Kip
    const wren = t.joinAt('Wren', { x: -80, z: -150 }); // far away
    chat(t, kip, 'psst, over here', 'whisper', wren);
    expect(heard(t, 'psst, over here').sort()).toEqual([kip, wren].sort());
    expect(heard(t, 'psst, over here')).not.toContain(pip);
    const line = t.sent.find((s) => s.m.type === 'chat' && s.to === wren)?.m;
    expect(line).toEqual(
      expect.objectContaining({ mode: 'whisper', fromName: 'Kip', to: wren, toName: 'Wren' }),
    );
    chat(t, kip, 'hello all');
    expect(heard(t, 'hello all')).toEqual([null]); // broadcast, as before
  });

  it('refuses a whisper to nobody, to yourself, to an unknown id, or to someone offline', () => {
    const t = town();
    const kip = t.joinAt('Kip', { x: 60, z: 40 });
    chat(t, kip, 'a', 'whisper');
    chat(t, kip, 'b', 'whisper', kip);
    chat(t, kip, 'c', 'whisper', 'p_nobody');
    const wren = t.joinAt('Wren', { x: 0, z: 0 });
    t.core.leave(wren);
    chat(t, kip, 'd', 'whisper', wren);
    expect(refused(t, kip).map((m) => ('reason' in m ? m.reason : null))).toEqual([
      'unknown_player',
      'unknown_player',
      'unknown_player',
      'offline',
    ]);
    expect(heard(t, 'd')).toEqual([]);
  });

  it('an NPC within whisperM of either of them overhears it, as a tainted memory; nobody else does', () => {
    const t = town();
    const hank = t.core.npcPose('hank');
    const kip = t.joinAt('Kip', { x: hank.x + WORLD.whisperM - 0.5, z: hank.z });
    const wren = t.joinAt('Wren', { x: hank.x + 60, z: hank.z });
    chat(t, kip, 'the beetle is under the third stone', 'whisper', wren);
    const near = overheard(t).filter((m) => m.npc_id === 'hank');
    expect(near).toEqual([
      {
        npc_id: 'hank',
        text: 'Overheard Kip whisper to Wren: the beetle is under the third stone',
        taint: 1,
        about_player: kip,
      },
    ]);
    // From the recipient's side too.
    chat(t, wren, 'thanks', 'whisper', kip);
    expect(overheard(t).filter((m) => m.npc_id === 'hank' && m.text.endsWith(': thanks'))).toHaveLength(1);
  });

  it('a whisper that may state an intent to die is never overheard (§16.10)', () => {
    const t = town();
    const hank = t.core.npcPose('hank');
    const kip = t.joinAt('Kip', { x: hank.x + 1, z: hank.z });
    const wren = t.joinAt('Wren', { x: hank.x + 2, z: hank.z });
    chat(t, kip, "I'm going to kill myself tonight", 'whisper', wren);
    expect(heard(t, "I'm going to kill myself tonight").sort()).toEqual([kip, wren].sort());
    expect(overheard(t)).toEqual([]);
  });
});

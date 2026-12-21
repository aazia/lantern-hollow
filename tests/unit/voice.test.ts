// Proximity voice (plan A1/A2): who hears whom (pure), then the hub with a fake media server: joining, publishing,
// pulling only what is in earshot, closing what is left behind, blocks, bans, the dead, and the HTTP bodies.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { handleVoice } from '../../server/core/voice-http.ts';
import { audibleSets, VOICE } from '../../src/sim/voice.ts';
import { FakeSfu } from './fake-sfu.ts';
import { makeTown, reply } from './harness.ts';

const none = () => false;
const all = () => true;
const at = (id: string, x: number) => ({ id, x, z: 0 });

describe('who hears whom (pure)', () => {
  it('within range, both ways; out of range, nobody', () => {
    const s = audibleSets([at('a', 0), at('b', 10), at('c', 40)], new Map(), none, all);
    expect([...s.get('a')!]).toEqual(['b']);
    expect([...s.get('b')!]).toEqual(['a']);
    expect([...s.get('c')!]).toEqual([]);
  });

  it('hysteresis: you keep hearing someone to leaveM, but only start inside rangeM', () => {
    const prev = new Map([['a', new Set(['b'])]]);
    const mid = VOICE.rangeM + 1;
    expect([...audibleSets([at('a', 0), at('b', mid)], prev, none, all).get('a')!]).toEqual(['b']);
    expect([...audibleSets([at('a', 0), at('b', mid)], new Map(), none, all).get('a')!]).toEqual([]);
    expect([...audibleSets([at('a', 0), at('b', VOICE.leaveM + 1)], prev, none, all).get('a')!]).toEqual([]);
  });

  it('a block hides both ways; someone who cannot take part hears and is heard by nobody', () => {
    const blocked = (a: string, b: string) => [a, b].sort().join() === 'a,b';
    const s = audibleSets([at('a', 0), at('b', 1), at('c', 2)], new Map(), blocked, all);
    expect([...s.get('a')!]).toEqual(['c']);
    expect([...s.get('b')!]).toEqual(['c']);
    const dead = audibleSets([at('a', 0), at('b', 1)], new Map(), none, (id) => id !== 'b');
    expect([...dead.get('a')!]).toEqual([]);
    expect([...dead.get('b')!]).toEqual([]);
  });

  it('at most maxHear voices, the nearest', () => {
    const crowd = Array.from({ length: 10 }, (_, i) => at(`p${i}`, i + 1));
    const s = audibleSets([at('me', 0), ...crowd], new Map(), none, all);
    expect([...s.get('me')!]).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  });
});

describe('the hub (fake media server)', () => {
  function world(opts: { off?: boolean } = {}) {
    const sfu = new FakeSfu();
    const t = makeTown({
      busy: {},
      ...(!opts.off && { sfu }),
      script: async () =>
        reply({
          say: 'Mm.',
          intent: false,
          scores: { relevance: 2, recognition: 1, continuity: 1, warmth: 2 },
          flags: [],
          reason: 'fine',
        }),
    });
    const voice = t.core.voice;
    const sent = (to: string, type: ServerMessage['type']) =>
      t.sent
        .filter((s) => s.to === to && s.m.type === type)
        .map((s) => s.m as never as Record<string, unknown>);
    const joinVoice = async (id: string) => {
      const s = await voice.start(id);
      if (!s.ok) throw new Error(s.reason);
      const p = await voice.publish(id, 'offer-sdp-0123456789', '0');
      if (!p.ok) throw new Error(p.reason);
    };
    return { ...t, sfu, voice, sent, joinVoice };
  }

  it('is off without a media server: no calls, no welcome flag', async () => {
    const w = world({ off: true });
    const kip = w.join('Kip');
    expect(w.voice.on).toBe(false);
    expect(await w.voice.start(kip)).toMatchObject({ ok: false, status: 404 });
  });

  it('start gives two sessions and relay credentials; publish names the track itself', async () => {
    const w = world();
    const kip = w.join('Kip');
    const s = await w.voice.start(kip);
    expect(s).toMatchObject({ ok: true });
    if (!s.ok) return;
    expect(s.pubSessionId).not.toBe(s.subSessionId);
    expect(s.iceServers.length).toBeGreaterThan(0);
    await w.voice.publish(kip, 'offer-sdp-0123456789', '0');
    expect(w.sfu.published.get(s.pubSessionId)).toEqual([VOICE.trackName]);
    expect(await w.voice.publish(kip, 'offer-sdp-0123456789', '0')).toMatchObject({ ok: false, status: 409 });
  });

  it('you may pull only people in earshot; others are refused; then it tells you who you hear', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo'); // both stand by Hank
    await w.joinVoice(kip);
    await w.joinVoice(mo);
    expect(await w.voice.pull(kip, [mo])).toMatchObject({ ok: false, status: 403 }); // before the first tick
    await w.voice.tick();
    expect(w.voice.hearing(kip)).toEqual([mo]);
    expect(w.sent(kip, 'voice').at(-1)).toMatchObject({ hear: [mo] });
    const r = await w.voice.pull(kip, [mo]);
    expect(r).toMatchObject({ ok: true, tracks: [{ speaker: mo, mid: '0' }] });
    expect(await w.voice.pull(kip, ['nobody'])).toMatchObject({ ok: false, status: 403 });
  });

  it('walk away and the pulled track is closed on the media server', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo');
    await w.joinVoice(kip);
    await w.joinVoice(mo);
    await w.voice.tick();
    await w.voice.pull(kip, [mo]);
    // Mo is far away now
    const far = w.core.move(mo, {
      type: 'move',
      v: 1,
      msgId: 'far',
      seqAck: 0,
      x: 500,
      y: 0,
      z: 500,
      rotY: 0,
    });
    void far;
    w.core.leave(mo);
    await w.voice.tick();
    expect(w.sfu.calls.some((c) => c.startsWith('close'))).toBe(true);
    expect(w.sent(kip, 'voiceTalking').at(-1)).toMatchObject({ playerId: mo, talking: false });
  });

  it('push to talk shows a ring to the people who hear you, and is written down (no audio)', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo');
    await w.joinVoice(kip);
    await w.joinVoice(mo);
    await w.voice.tick();
    w.voice.talk(kip, true);
    expect(w.sent(mo, 'voiceTalking').at(-1)).toMatchObject({ playerId: kip, talking: true });
    w.voice.talk(kip, false);
    const log = w.sql.all<{ kind: string; detail: string | null }>(
      'SELECT kind, detail FROM voice_log WHERE player_id = ? ORDER BY id',
      kip,
    );
    expect(log.map((l) => l.kind)).toEqual(['join', 'talk', 'stop']);
    expect(JSON.parse(log[1]!.detail!)).toEqual({ heard: [mo] });
  });

  it('a block, a ban and a ghost keep voices apart; a ban refuses joining', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo');
    await w.joinVoice(kip);
    await w.joinVoice(mo);
    w.sql.run('INSERT INTO voice_blocks (player_id, blocked_id, at) VALUES (?, ?, 0)', kip, mo);
    await w.voice.tick();
    expect(w.voice.hearing(kip)).toEqual([]);
    expect(w.voice.hearing(mo)).toEqual([]);
    w.sql.run('DELETE FROM voice_blocks');
    await w.voice.tick();
    expect(w.voice.hearing(kip)).toEqual([mo]);
    w.sql.run('INSERT INTO voice_bans (player_id, at, until, by) VALUES (?, 0, NULL, ?)', mo, 'azia');
    await w.voice.tick();
    expect(w.voice.hearing(kip)).toEqual([]);
    expect(await w.voice.start(mo)).toMatchObject({ ok: false, status: 403 });
  });

  it('a media server that is down is a plain refusal, not a crash', async () => {
    const w = world();
    const kip = w.join('Kip');
    w.sfu.down = true;
    expect(await w.voice.start(kip)).toMatchObject({ ok: false, status: 502 });
  });

  it('the HTTP bodies are checked', async () => {
    const w = world();
    const kip = w.join('Kip');
    expect(await handleVoice(w.voice, kip, 'nope', {})).toMatchObject({ status: 404 });
    expect(await handleVoice(w.voice, kip, 'publish', { sdp: 'x' })).toMatchObject({ status: 400 });
    expect(await handleVoice(w.voice, kip, 'pull', { speakers: [], extra: 1 })).toMatchObject({
      status: 400,
    });
    const started = await handleVoice(w.voice, kip, 'start', {});
    expect(started.status).toBe(200);
    expect(JSON.stringify(started.body)).not.toMatch(/secret|token/i);
  });
});

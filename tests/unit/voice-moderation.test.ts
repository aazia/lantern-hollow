// Voice moderation (plan A4): blocking someone's voice, Azia's voice ban (text untouched), the voice timeline on a
// report (no audio), and the admin routes.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { FakeSfu } from './fake-sfu.ts';
import { makeTown, reply } from './harness.ts';

function world() {
  const sfu = new FakeSfu();
  const t = makeTown({
    busy: {},
    sfu,
    script: async () =>
      reply({
        say: 'Mm.',
        intent: false,
        scores: { relevance: 2, recognition: 1, continuity: 1, warmth: 2 },
        flags: [],
        reason: 'fine',
      }),
  });
  const inVoice = async (id: string) => {
    await t.core.voice.start(id);
    await t.core.voice.publish(id, 'offer-sdp-0123456789', '0');
  };
  const last = <T extends ServerMessage['type']>(to: string, type: T) =>
    t.sent.filter((s) => s.to === to && s.m.type === type).at(-1)?.m as
      Extract<ServerMessage, { type: T }> | undefined;
  let n = 0;
  const block = (who: string, other: string, blocked: boolean) =>
    t.core.voiceBlock(who, {
      type: 'voiceBlock',
      v: 1,
      msgId: `vb-${n++}`,
      seqAck: 0,
      playerId: other,
      blocked,
    });
  return { ...t, sfu, inVoice, last, block };
}

describe('blocking a voice', () => {
  it('both ways, listed with names for the one who blocked, and undone by unblocking', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo');
    await w.inVoice(kip);
    await w.inVoice(mo);
    await w.core.voice.tick();
    expect(w.core.voice.hearing(kip)).toEqual([mo]);
    w.block(kip, mo, true);
    expect(w.last(kip, 'voiceBlocks')!.blocked).toEqual([{ playerId: mo, name: 'Mo' }]);
    expect(w.last(mo, 'voiceBlocks')!.blocked).toEqual([]); // they are not told
    await w.core.voice.tick();
    expect(w.core.voice.hearing(kip)).toEqual([]);
    expect(w.core.voice.hearing(mo)).toEqual([]);
    w.block(kip, mo, false);
    await w.core.voice.tick();
    expect(w.core.voice.hearing(kip)).toEqual([mo]);
  });

  it('you cannot block yourself or someone who does not exist', () => {
    const w = world();
    const kip = w.join('Kip');
    w.block(kip, kip, true);
    w.block(kip, 'nobody', true);
    expect(w.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM voice_blocks')?.n).toBe(0);
  });
});

describe('a voice ban', () => {
  it('lets go of them at the next tick, keeps text chat, and ends when it expires', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo');
    await w.inVoice(kip);
    await w.inVoice(mo);
    await w.core.voice.tick();
    w.core.voice.ban(mo, 'azia', 2);
    await w.core.voice.tick();
    expect(w.core.voice.hearing(kip)).toEqual([]);
    expect(await w.core.voice.start(mo)).toMatchObject({ ok: false, status: 403 });
    // text is untouched: chatting still works
    w.core.chat(mo, { type: 'chat', v: 1, msgId: 'c1', seqAck: 0, text: 'hello' });
    expect(w.sql.one<{ n: number }>('SELECT COUNT(*) AS n FROM chat_log')?.n).toBe(1);
    w.clock.advance(3 * 3_600_000);
    expect(await w.core.voice.start(mo)).toMatchObject({ ok: true });
  });
});

describe('a report carries the voice timeline', () => {
  it('who joined and talked, and whether the other could hear: never audio, nobody else', async () => {
    const w = world();
    const kip = w.join('Kip');
    const mo = w.join('Mo');
    const zed = w.join('Zed');
    await w.inVoice(kip);
    await w.inVoice(mo);
    await w.inVoice(zed);
    await w.core.voice.tick();
    w.core.voice.talk(mo, true);
    w.core.voice.talk(mo, false);
    w.core.voice.talk(zed, true); // not part of this report
    w.clock.advance(SIM_CONFIG.tickMs);
    w.core.tick();
    w.core.report(kip, {
      type: 'report',
      v: 1,
      msgId: 'r1',
      seqAck: 0,
      playerId: mo,
      reason: 'kept shouting',
    });
    const rep = w.core.reports.list()[0]!;
    const voice = rep.snapshot.voice!;
    expect(voice.every((e) => e.playerId === kip || e.playerId === mo)).toBe(true);
    expect(voice.find((e) => e.kind === 'talk')).toMatchObject({ playerId: mo, heardOther: true });
    expect(JSON.stringify(voice)).not.toContain(zed);
  });
});

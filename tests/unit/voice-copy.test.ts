// The words around voice (plan A5): the notice is the one Azia approved and nothing else claims more than it can keep
// true, and the frog's voice answers are hidden while voice is off.
import { afterEach, describe, expect, it } from 'vitest';
import copy from '../../content/cast/voice/v1.json' with { type: 'json' };
import { z } from 'zod';
import { findAnswer, topics } from '../../src/ui/frogHelp.ts';
import { setOff } from '../../src/ui/features.ts';

const Copy = z.strictObject({
  $comment: z.string(),
  notice: z.string().max(80),
  howTo: z.string().includes('{key}'),
  blockHint: z.string(),
  banned: z.string(),
  unavailable: z.string(),
});

afterEach(() => setOff([]));

describe('voice copy', () => {
  it('parses; the notice is one short line saying it is not recorded or monitored', () => {
    const c = Copy.parse(copy);
    expect(c.notice).toBe('Voice is not recorded or monitored.');
    expect(c.notice.split('\n')).toHaveLength(1);
  });

  it('nothing in the copy or the frog promises more than is true (no "private", "safe", "encrypted")', () => {
    const all = JSON.stringify(copy).toLowerCase();
    for (const w of ['private', 'safe', 'encrypted', 'secure', 'anonymous']) expect(all, w).not.toContain(w);
  });

  it('the frog answers about voice only while voice is on', () => {
    setOff(['voice']);
    expect(findAnswer('is voice recorded')?.id).not.toBe('voice-privacy');
    expect(
      topics()
        .flatMap((t) => t.entries)
        .some((e) => e.id.startsWith('voice')),
    ).toBe(false);
    setOff([]);
    expect(findAnswer('is voice recorded')?.id).toBe('voice-privacy');
    expect(findAnswer('how do I use the microphone')?.id).toBe('voice');
  });
});

describe('welcome says whether voice is off', () => {
  it('"voice" is in welcome.off without a media server, and not with one', async () => {
    const { makeTown, reply } = await import('./harness.ts');
    const { FakeSfu } = await import('./fake-sfu.ts');
    const script = async () => reply({ say: 'Mm.', intent: false });
    const offOf = (t: ReturnType<typeof makeTown>) => {
      const id = t.join('Kip');
      const w = t.sent.find((s) => s.to === id && s.m.type === 'welcome')?.m as { off?: string[] };
      return w.off ?? [];
    };
    expect(offOf(makeTown({ busy: {}, script }))).toContain('voice');
    expect(offOf(makeTown({ busy: {}, script, sfu: new FakeSfu() }))).not.toContain('voice');
  });
});

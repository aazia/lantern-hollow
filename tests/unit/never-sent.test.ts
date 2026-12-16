// Decision #161: relationship values are never shown to players. No message the server sends to a player carries a
// friendship, affinity, trust or respect value, a band, or the judge's scores; only Azia's admin views see them.
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ServerMessage } from '../../shared/messages.ts';
import { makeTown, reply } from './harness.ts';

const SECRET_KEY =
  /friendship|affinity|bond|band|trust|respect|standing|closeness|warmth|recognition|relevance|continuity|scores?$|judg/i;

/** Every property name anywhere in a value. */
function keysOf(v: unknown, out: string[] = []): string[] {
  if (Array.isArray(v)) for (const x of v) keysOf(x, out);
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      out.push(k);
      keysOf(x, out);
    }
  return out;
}

describe('relationship values never reach players', () => {
  it('no server message type has a field for one (checked on the schema, so new types are covered)', () => {
    const names = keysOf(z.toJSONSchema(ServerMessage, { unrepresentable: 'any' })).filter((k) =>
      SECRET_KEY.test(k),
    );
    // `properties` keys are field names; anything matching would be a leak waiting to happen.
    expect(names).toEqual([]);
    expect(keysOf({ type: 'x', npc: { friendship: 3 } }).some((k) => SECRET_KEY.test(k))).toBe(true); // the scan works
  });

  it('a town day with judged turns, openers, goodbyes and chat sends none to players', async () => {
    const great = { relevance: 3, recognition: 3, continuity: 3, warmth: 3 } as const;
    const t = makeTown({
      busy: {},
      script: async () =>
        reply({
          say: 'That is a good thought. What else is on your mind?',
          intent: false,
          importance: 3,
          scores: great,
          flags: [],
          reason: 'They see me.',
          topics: ['river'],
          quote_used: null,
        }),
    });
    const kip = t.join('Kip');
    const mo = t.join('Mo', 2);
    const azia = t.joinAt('Azia', { x: 50, z: 50 }, true);
    for (const line of [
      'Hello Hank',
      'What do you trap?',
      'Thoreau would like this place',
      'Thank you, really',
    ])
      await t.talk(kip, line);
    t.core.chat(kip, { type: 'chat', v: 1, msgId: 'chat-msg-01', seqAck: 0, text: 'hi Mo' });
    for (let i = 0; i < 60; i++) {
      t.clock.advance(5_000);
      t.core.tick();
    }
    t.core.leave(kip);
    await t.talk(mo, 'Hi');
    expect(t.core.memory.bond('hank', { kind: 'player', id: kip })).toBeGreaterThan(0); // values did move

    const toPlayers = t.sent.filter((s) => s.to !== azia && !s.m.type.startsWith('admin'));
    expect(toPlayers.length).toBeGreaterThan(5);
    const leaks = toPlayers.flatMap((s) =>
      keysOf(s.m)
        .filter((k) => SECRET_KEY.test(k))
        .map((k) => `${s.m.type}.${k}`),
    );
    expect(leaks).toEqual([]);
  });
});

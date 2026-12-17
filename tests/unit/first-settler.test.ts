// A new account makes its first settler before it plays (welcome.needsSettler, `settle`): held at the arrival bank
// until then; the same person afterwards; names unique; retries safe. Accounts from before the switch are never held,
// and local test accounts can take the default look.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { defaultLook } from '../../shared/settler.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const draft = (name: string) => ({ name, driftedFrom: '', leavingBehind: '', look: defaultLook() });

function town(sql = nodeSql(), start?: number) {
  const t = makeTown({
    busy: {},
    script: async () => reply({ say: 'Evening.', intent: false }),
    firstSettler: true,
    sql,
    ...(start !== undefined && { start }),
  });
  let n = 0;
  const settle = (who: string, settler: unknown, msgId = `s-${(n++).toString().padStart(4, '0')}`) => {
    t.core.settle(who, { type: 'settle', v: 1, msgId, seqAck: 0, settler });
    const m = t.sent.map((s) => s.m).find((x) => 'replyTo' in x && x.replyTo === msgId) as
      Of<'settled'> | Of<'error'> | undefined;
    return m?.type === 'settled'
      ? `settled:${m.name}`
      : m?.type === 'error'
        ? `${m.code}:${m.reason}`
        : undefined;
  };
  return { ...t, settle };
}

describe('first settler', () => {
  it('a new account is told to make its settler, and is held until it does', () => {
    const t = town();
    const kip = t.join('kip');
    const w = t.sent.filter((s) => s.to === kip && s.m.type === 'welcome').at(-1)?.m as Of<'welcome'>;
    expect(w.needsSettler).toBe(true);
    expect(t.core.gate(kip, 'move')).toBe('drop');
    for (const type of ['talk', 'chat', 'act', 'deal', 'chess', 'ask', 'report'] as const)
      expect(t.core.gate(kip, type)).toBe('refuse');
    for (const type of ['hello', 'ping', 'settle', 'typing'] as const)
      expect(t.core.gate(kip, type)).toBe('ok');
  });

  it('settling keeps the same person, sets their name, tells everyone, and frees them', () => {
    const t = town();
    const kip = t.join('kip');
    const wren = t.join('wren', 2);
    expect(t.settle(kip, draft('Kip Moss'))).toBe('settled:Kip Moss');
    expect(
      t.sql.one<{ name: string; settler: string }>('SELECT name, settler FROM players WHERE id = ?', kip),
    ).toMatchObject({
      name: 'Kip Moss',
    });
    const told = t.sent
      .filter((s) => (s.to === null || s.to === wren) && s.m.type === 'joined')
      .map((s) => (s.m as Of<'joined'>).player);
    expect(told.at(-1)).toMatchObject({ id: kip, name: 'Kip Moss' });
    expect(t.core.gate(kip, 'talk')).toBe('ok');
    t.join('kip'); // back later: no creation again
    const w = t.sent.filter((s) => s.to === kip && s.m.type === 'welcome').at(-1)?.m as Of<'welcome'>;
    expect(w.needsSettler).toBeUndefined();
  });

  it('refuses a bad settler, a taken name, and a second settling; a retry gets the same answer', () => {
    const t = town();
    const kip = t.join('kip');
    const wren = t.join('wren', 2);
    expect(t.settle(kip, { name: 'Kip' })).toBe('settle_refused:bad_settler');
    expect(t.settle(wren, draft('Wren Ash'))).toBe('settled:Wren Ash');
    expect(t.settle(kip, draft('wren ash'))).toBe('settle_refused:name_taken');
    expect(t.settle(kip, draft('Kip Moss'), 'once')).toBe('settled:Kip Moss');
    expect(t.settle(kip, draft('Kip Moss'), 'once')).toBe('settled:Kip Moss');
    expect(t.settle(kip, draft('Kip Other'))).toBe('settle_refused:already_settled');
  });

  it('accounts made before first-settler was switched on are never held', () => {
    const sql = nodeSql();
    const before = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }), sql });
    const old = before.join('old');
    const after = town(sql, before.clock.now() + 60_000); // the same world, restarted with the switch on
    expect(after.core.needsSettler(old)).toBe(false);
    expect(after.core.needsSettler(after.join('new'))).toBe(true);
  });

  it('a local test account can take the default look and play at once', () => {
    const t = town();
    const bot = t.join('bot');
    t.core.defaultSettler(bot);
    expect(t.core.gate(bot, 'talk')).toBe('ok');
    expect(
      JSON.parse(t.sql.one<{ s: string }>('SELECT settler AS s FROM players WHERE id = ?', bot)?.s ?? '{}'),
    ).toMatchObject({
      default: true,
    });
  });

  it('off (tests, before the switch): nobody is held', () => {
    const t = makeTown({ busy: {}, script: async () => reply({ say: 'Hm.', intent: false }) });
    expect(t.core.gate(t.join('kip'), 'talk')).toBe('ok');
  });
});

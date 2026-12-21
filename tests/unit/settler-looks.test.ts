// Settler looks on the wire (shared/settler.ts SettlerLook): your own in `welcome` and `settled`, everyone's in
// `welcome.players` and `joined`, never in `snap`; a stored look that no longer checks out is never forwarded; and a
// deleted account's look is never sent again.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { defaultLook } from '../../shared/settler.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const moth = defaultLook('moth-kin');

function town(sql = nodeSql()) {
  const t = makeTown({
    busy: {},
    script: async () => reply({ say: 'Evening.', intent: false }),
    firstSettler: true,
    sql,
  });
  let n = 0;
  const settle = (who: string, name: string) =>
    t.core.settle(who, {
      type: 'settle',
      v: 1,
      msgId: `s-${(n++).toString().padStart(4, '0')}`,
      seqAck: 0,
      settler: { name, driftedFrom: '', leavingBehind: '', look: moth },
    });
  const last = <T extends ServerMessage['type']>(to: string | null, type: T) =>
    t.sent.filter((s) => s.to === to && s.m.type === type).at(-1)?.m as Of<T> | undefined;
  const rejoin = (id: string, name: string) => {
    t.sent.length = 0;
    t.core.hello(id, name, { x: 0, y: 0, z: 0, rotY: 0 }, 0, false);
    return last(id, 'welcome')!;
  };
  return { ...t, settle, last, rejoin };
}

describe('settler looks', () => {
  it('none before the settler is made; then in settled, joined and every welcome, never in snap', () => {
    const t = town();
    const kip = t.join('kip');
    const ada = t.join('ada');
    expect(t.last(kip, 'welcome')!.look).toBeUndefined();
    t.settle(kip, 'Kip');
    expect(t.last(kip, 'settled')!.look).toEqual(moth);
    const joined = t.sent.filter((s) => s.m.type === 'joined').at(-1)!.m as Of<'joined'>;
    expect(joined.player).toMatchObject({ id: kip, name: 'Kip', look: moth });

    const mine = t.rejoin(kip, 'Kip');
    expect(mine.look).toEqual(moth);
    expect(mine.players.find((p) => p.id === kip)?.look).toEqual(moth);
    const theirs = t.rejoin(ada, 'ada');
    expect(theirs.players.find((p) => p.id === kip)?.look).toEqual(moth);
    expect(theirs.players.find((p) => p.id === ada)?.look).toBeUndefined(); // not settled yet: the drifter default

    t.clock.advance(5_000);
    t.core.tick();
    const snaps = t.sent.filter((s) => s.m.type === 'snap');
    expect(snaps.length).toBeGreaterThan(0);
    for (const s of snaps) expect(JSON.stringify(s.m)).not.toContain('"look"');
  });

  it('a stored look that no longer checks out is never forwarded', () => {
    const sql = nodeSql();
    const first = town(sql);
    const kip = first.join('kip');
    first.settle(kip, 'Kip');
    sql.run(
      'UPDATE players SET settler = ? WHERE id = ?',
      JSON.stringify({ name: 'Kip', look: { ...moth, kin: 'dragon' } }),
      kip,
    );
    const again = town(sql); // a restart: nothing cached
    again.online.add(kip);
    const w = again.rejoin(kip, 'Kip');
    expect(w.look).toBeUndefined();
    expect(w.players.find((p) => p.id === kip)?.look).toBeUndefined();
  });

  it("a deleted account's look is never sent again", () => {
    const t = town();
    const kip = t.join('kip');
    const ada = t.join('ada');
    t.settle(kip, 'Kip');
    expect(t.core.lookFor(kip)).toEqual(moth);
    t.core.leave(kip);
    t.online.delete(kip);
    expect(t.core.deleteMine(kip, 'f'.repeat(64))?.leftovers).toEqual([]);
    expect(t.core.lookFor(kip)).toBeNull();
    const w = t.rejoin(ada, 'ada');
    expect(w.players.some((p) => p.id === kip)).toBe(false);
    expect(JSON.stringify(t.sent)).not.toContain('moth-kin');
  });
});

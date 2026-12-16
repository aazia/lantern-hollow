// Camps and sleep on the server (survival.md §16.2): pitch a claim, it stands at the next dawn, sleep in it to log off, closing the
// browser elsewhere puts you to bed there, and the pantry works at your tent.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { makeTown, reply } from './harness.ts';
import { nextDawn, pitchProblem, TENTS, TentsFile } from '../../src/sim/tents.ts';
import TENTS_JSON from '../../content/rules/tents.json' with { type: 'json' };
import { hollowTime } from '../../src/sim/clock.ts';
import { COLLIDERS } from '../../shared/colliders.ts';
import { PLACES } from '../../shared/places.ts';
import { inClearing, isWater, riverW, riverX } from '../../src/core/terrain.ts';
import { isOpen } from '../../src/core/collide.ts';

const RULES = TentsFile.parse(TENTS_JSON);
type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const HOUR = 3_600_000;

function town() {
  const t = makeTown({ busy: {}, script: async () => reply({ say: 'Evening.', intent: false }) });
  const to = <T extends ServerMessage['type']>(playerId: string | null, type: T) =>
    t.sent
      .filter((s) => (playerId === null || s.to === playerId || s.to === null) && s.m.type === type)
      .map((s) => s.m as Of<T>);
  /** A settler standing somewhere open, well away from Hank and the named places. */
  const settle = (name: string, x = 60, z = 40) => t.joinAt(name, { x, z });
  let n = 0;
  const act = (
    playerId: string,
    action: Of<'error'> extends never ? never : Parameters<typeof t.core.act>[1]['action'],
  ) => {
    const msgId = `act-${(n++).toString().padStart(4, '0')}`;
    t.core.act(playerId, { type: 'act', v: 1, msgId, seqAck: 0, action });
    return msgId;
  };
  const refused = (playerId: string, msgId: string) =>
    t.sent.map((s) => s.m).find((m): m is Of<'error'> => m.type === 'error' && m.replyTo === msgId)?.reason;
  return { ...t, to, settle, act, refused };
}

describe('pitching (pure rules)', () => {
  const base = { shape: 'dome', playerId: 'p1', rules: RULES, places: [], camps: [], colliders: COLLIDERS };
  it('needs a real shape, room from other camps, and room from named places', () => {
    expect(pitchProblem({ ...base, at: { x: 0, z: 0 } })).toBeNull();
    expect(pitchProblem({ ...base, shape: 'castle', at: { x: 0, z: 0 } })).toBe('not a tent shape');
    expect(
      pitchProblem({
        ...base,
        at: { x: 0, z: 0 },
        camps: [{ playerId: 'p2', x: TENTS.minCampGap - 1, z: 0, shape: 'dome' }],
      }),
    ).toBe('too close to another camp');
    expect(
      pitchProblem({ ...base, at: { x: 0, z: 0 }, camps: [{ playerId: 'p1', x: 1, z: 0, shape: 'dome' }] }), // your own old one
    ).toBeNull();
    expect(
      pitchProblem({ ...base, at: { x: 0, z: 0 }, places: [{ name: 'The fire', kind: 'fire', x: 1, z: 1 }] }),
    ).toBe('too close to the fire');
  });

  it('not in the river, not in a clearing, not on a tree; the refusal points to room nearby', () => {
    const z = 0;
    expect(isWater(riverX(z), z)).toBe(true);
    expect(pitchProblem({ ...base, at: { x: riverX(z), z } })).toMatch(/^that's the river/);
    const bank = { x: riverX(118) - (riverW(118) + 3), z: 118 }; // the arrival bank
    expect(inClearing(bank.x, bank.z)).toBe(true);
    expect(pitchProblem({ ...base, at: bank })).toMatch(
      /^clearings are shared ground: there's room .+ (east|west|north|south)/,
    );
    const tree = COLLIDERS.find((c) => c.kind === 'circle' && !isWater(c.x, c.z) && !inClearing(c.x, c.z));
    expect(tree).toBeDefined();
    expect(pitchProblem({ ...base, at: { x: tree?.x ?? 0, z: tree?.z ?? 0 } })).toMatch(
      /^not enough room between the trees: there's room/,
    );
  });

  it('the hollow has room for 50 camps, 6 apart, outside the water, the clearings and the trees', () => {
    const camps: { playerId: string; x: number; z: number; shape: string }[] = [];
    for (let z = -140; z <= 140 && camps.length < 50; z += 2)
      for (let x = riverX(z) - 38; x <= riverX(z) + 38 && camps.length < 50; x += 2)
        if (!pitchProblem({ ...base, playerId: `p${camps.length}`, at: { x, z }, camps, places: PLACES }))
          camps.push({ playerId: `p${camps.length}`, x, z, shape: 'dome' });
    expect(camps).toHaveLength(50);
    for (const c of camps) expect(isOpen(c.x, c.z, 1, COLLIDERS) && !isWater(c.x, c.z)).toBe(true);
  });

  it('a claim goes up at the next dawn (05:30 New York)', () => {
    const evening = Date.UTC(2026, 11, 17, 1, 0); // 20:00 New York, Dec 16
    const d = nextDawn(evening);
    expect(hollowTime(d)).toMatchObject({ hour: 5, minute: 30, dayKey: '2026-12-17' });
    expect(nextDawn(d)).toBe(d + 24 * HOUR);
  });
});

describe('camps on the server', () => {
  it('a new settler has a tent kit; pitching makes a claim everyone sees, and it stands at dawn', () => {
    const t = town();
    const kip = t.settle('Kip');
    const me = t.core.snapshot().players.find((p) => p.id === kip);
    expect(t.core.survival.carries(kip, 'tent-kit')).toBe(1);
    const id = t.act(kip, { type: 'pitch', x: me?.x ?? 0, z: me?.z ?? 0, shape: 'dome', colour: '#c06040' });
    expect(t.refused(kip, id)).toBeUndefined();
    const claimed = t
      .to(null, 'camps')
      .at(-1)
      ?.camps.find((c) => c.playerId === kip);
    expect(claimed?.claim).toMatchObject({ shape: 'dome', colour: '#c06040' });
    expect(claimed?.tent).toBeUndefined(); // the first night is tentless

    const until = (claimed?.claim?.standsAt ?? 0) - t.clock.now();
    for (let left = until + 60_000; left > 0; left -= 10 * 60_000) {
      t.clock.advance(Math.min(10 * 60_000, left));
      t.core.tick();
    }
    const stood = t
      .to(null, 'camps')
      .at(-1)
      ?.camps.find((c) => c.playerId === kip);
    expect(stood?.tent).toMatchObject({ shape: 'dome' });
    expect(stood?.claim).toBeUndefined();
  });

  it('refuses: no kit, too far from where you stand, too close to another camp', () => {
    const t = town();
    const kip = t.settle('Kip', 60, 40);
    const mo = t.settle('Mo', 63, 40);
    t.act(kip, { type: 'pitch', x: 60, z: 40, shape: 'ridge', colour: '#336699' });
    expect(t.refused(mo, t.act(mo, { type: 'pitch', x: 63, z: 40, shape: 'ridge', colour: '#336699' }))).toBe(
      'too close to another camp',
    );
    expect(t.refused(mo, t.act(mo, { type: 'pitch', x: 90, z: 40, shape: 'ridge', colour: '#336699' }))).toBe(
      'stand where you want it',
    );
    const p = t.core.survival.get(mo);
    t.core.survival.save(mo, { ...p, bag: { ...p.bag, items: [] } }, t.clock.now());
    expect(t.refused(mo, t.act(mo, { type: 'pitch', x: 63, z: 40, shape: 'ridge', colour: '#336699' }))).toBe(
      'you need a tent kit',
    );
  });
});

/** Kip with a standing tent where he stands (pitched, then away until a dawn passes, then back). Waiting a night
 *  online would starve him into a ghost (survival.md §16.6), so he waits offline, as a player would. */
function camped() {
  const t = town();
  const kip = t.settle('Kip', 60, 40);
  t.act(kip, { type: 'pitch', x: 60, z: 40, shape: 'dome', colour: '#c06040' });
  t.core.leave(kip);
  t.online.delete(kip);
  t.clock.advance(nextDawn(t.clock.now()) - t.clock.now() + 60_000);
  t.core.tick();
  t.settle('Kip', 60, 40);
  return { t, kip };
}

describe('sleeping', () => {
  it('sleep in your own tent: saved, put to bed inside, and told; you wake there next time', () => {
    const { t, kip } = camped();
    const id = t.act(kip, { type: 'sleep' });
    expect(t.to(kip, 'slept').at(-1)?.replyTo).toBe(id);
    t.core.leave(kip);
    const row = t.sql.one<{ x: number; z: number; asleep_at: number | null }>(
      'SELECT x, z, asleep_at FROM players WHERE id = ?',
      kip,
    );
    expect(row?.asleep_at).not.toBeNull();
    expect(Math.hypot((row?.x ?? 0) - 60, (row?.z ?? 0) - 40)).toBeLessThan(1);
    t.clock.advance(8 * HOUR);
    t.settle('Kip', 60, 40);
    expect(
      t.sql.one<{ a: number | null }>('SELECT asleep_at AS a FROM players WHERE id = ?', kip)?.a,
    ).toBeNull();
  });

  it('the first night, before the tent stands: sleep under the stars at your claim (no pantry yet)', () => {
    const t = town();
    const kip = t.settle('Kip', 60, 40);
    t.act(kip, { type: 'pitch', x: 60, z: 40, shape: 'dome', colour: '#c06040' });
    expect(t.core.camps.of(kip)?.tent).toBeUndefined(); // still a claim
    expect(t.refused(kip, t.act(kip, { type: 'pantryPut', slot: 0, qty: 1 }))).toBe('not at your tent');
    const id = t.act(kip, { type: 'sleep' });
    expect(t.to(kip, 'slept').at(-1)).toEqual(expect.objectContaining({ replyTo: id, underStars: true }));
    t.core.leave(kip);
    const row = t.sql.one<{ x: number; z: number; asleep_at: number | null }>(
      'SELECT x, z, asleep_at FROM players WHERE id = ?',
      kip,
    );
    expect(row?.asleep_at).not.toBeNull();
    expect(Math.hypot((row?.x ?? 0) - 60, (row?.z ?? 0) - 40)).toBeLessThan(1);
  });

  it("you can't sleep away from your tent, or without one", () => {
    const t = town();
    const kip = t.settle('Kip');
    expect(t.refused(kip, t.act(kip, { type: 'sleep' }))).toBe('sleep in your own tent');
  });

  it('closing the browser elsewhere puts you to bed in your tent; mid-talk, the conversation ends cleanly first', async () => {
    const { t, kip } = camped();
    const n = t.core.npcPose();
    t.core.leave(kip);
    t.settle('Kip', n.x + 1, n.z); // back, and walk over to Hank
    await t.talk(kip, 'Hello Hank');
    t.core.leave(kip); // closes mid-conversation
    // The conversation is wrapped up first: its write-up job is queued, nothing lost.
    const ep = t.sql.one<{ n: number }>(
      "SELECT COUNT(*) AS n FROM jobs WHERE kind = 'summarise' AND payload LIKE ?",
      `%${kip}%`,
    )?.n;
    expect(ep).toBeGreaterThan(0);
    const row = t.sql.one<{ x: number; z: number; asleep_at: number | null }>(
      'SELECT x, z, asleep_at FROM players WHERE id = ?',
      kip,
    );
    expect(Math.hypot((row?.x ?? 0) - 60, (row?.z ?? 0) - 40)).toBeLessThan(1);
    expect(row?.asleep_at).not.toBeNull();
  });

  it('the pantry works at your standing tent, and only there', () => {
    const { t, kip } = camped();
    const p = t.core.survival.get(kip);
    t.core.survival.save(
      kip,
      {
        ...p,
        bag: { ...p.bag, items: [...p.bag.items, { item: 'glowcap', qty: 2, madeAt: t.clock.now() }] },
      },
      t.clock.now(),
    );
    const slot = t.core.survival.get(kip).bag.items.findIndex((s) => s.item === 'glowcap');
    const put = t.act(kip, { type: 'pantryPut', slot, qty: 2 });
    expect(t.refused(kip, put)).toBeUndefined();
    expect(t.core.survival.get(kip).pantry.items[0]).toMatchObject({ item: 'glowcap', qty: 2 });
  });
});

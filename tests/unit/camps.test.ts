// Camps and sleep on the server (survival.md §16.2): pitch a claim, it stands at the next dawn, sleep in it to log off, closing the
// browser elsewhere puts you to bed there, and the pantry works at your tent.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { makeTown, reply } from './harness.ts';
import { groundOk, nextDawn, pitchProblem, TENTS, TentsFile, tentReach } from '../../src/sim/tents.ts';
import TENTS_JSON from '../../content/rules/tents.json' with { type: 'json' };
import { hollowTime } from '../../src/sim/clock.ts';
import { COLLIDERS } from '../../shared/colliders.ts';
import { PLACES } from '../../shared/places.ts';
import { inClearing, isWater, riverW, riverX, SITES } from '../../src/core/terrain.ts';
import { isOpen } from '../../src/core/collide.ts';
import { planRoutes } from '../../src/sim/paths.ts';
import { bedPose, doorPose, tentColliders } from '../../src/core/tents.ts';
import { heightAt } from '../../src/core/terrain.ts';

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

  it('keeps tents out of the chess sites (content/world/clearings.json): shared ground, like the clearings', () => {
    for (const site of SITES) {
      expect(pitchProblem({ ...base, at: { x: site.x, z: site.z } }), site.id).toMatch(
        /^clearings are shared ground/,
      );
      expect(groundOk(site.x, site.z, tentReach(RULES, 'dome')), site.id).toBe(false);
    }
  });

  it('leaves a memorial tree room: a tent edge at least TENTS.memorialClear from it', () => {
    const reach = tentReach(RULES, 'dome');
    const at = { x: 0, z: 0 };
    const tree = (d: number) => [{ x: d, z: 0 }];
    expect(pitchProblem({ ...base, at, memorials: tree(reach + TENTS.memorialClear - 0.1) })).toBe(
      'too close to a memorial tree; leave it some room',
    );
    expect(pitchProblem({ ...base, at, memorials: tree(reach + TENTS.memorialClear + 0.1) })).toBeNull();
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

  it('with your facing, the hint says where to turn, never a compass point (you can only turn)', () => {
    const bank = { x: riverX(118) - (riverW(118) + 3), z: 118 };
    const compass = pitchProblem({ ...base, at: bank }) ?? '';
    const words = (facing: number) => pitchProblem({ ...base, at: bank, facing }) ?? '';
    expect(words(0)).toMatch(/there's room .+ (ahead|behind you|to your (left|right))/);
    expect(words(0)).not.toMatch(/north|south|east|west/);
    // turning to face the room makes it "ahead"; turning your back on it, "behind you"
    const m = compass.match(/(about (\d+) m|a few steps) (.+)$/);
    expect(m).not.toBeNull();
    const dir = [
      'east',
      'north-east',
      'north',
      'north-west',
      'west',
      'south-west',
      'south',
      'south-east',
    ].indexOf(m?.[3] ?? '');
    expect(dir).toBeGreaterThanOrEqual(0);
    // compass angle a (from +x toward +z); forward (−sin y, −cos y) points along it when y = −a − π/2
    const a = (dir * Math.PI) / 4;
    expect(words(-a - Math.PI / 2)).toMatch(/ahead$/);
    expect(words(-a + Math.PI / 2)).toMatch(/behind you$/);
    expect(words(-a)).toMatch(/to your (left|right)$/);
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

describe('one tent spot each', () => {
  const at = { type: 'pitch', x: 60, z: 40, shape: 'dome', colour: '#c06040' } as const;

  it('a second pitch is refused while claimed and once standing; a resend of the first is still a yes', () => {
    const t = town();
    const kip = t.settle('Kip');
    t.act(kip, at);
    expect(t.refused(kip, t.act(kip, at))).toBeUndefined();
    const elsewhere = { ...at, x: 63 };
    expect(t.refused(kip, t.act(kip, elsewhere))).toBe('you already have a tent spot');
    // Away for the night, as camped() does.
    t.core.leave(kip);
    t.online.delete(kip);
    t.clock.advance(nextDawn(t.clock.now()) - t.clock.now() + 60_000);
    t.core.tick();
    t.settle('Kip');
    expect(t.core.camps.of(kip)?.tent).toMatchObject({ x: 60, z: 40 });
    expect(t.refused(kip, t.act(kip, elsewhere))).toBe('you already have a tent spot');
    expect(t.core.camps.of(kip)?.claim).toBeUndefined();
  });
});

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
    t.settle('Kip', n.x + 1, n.z); // back: you wake at your tent's door (solid tents), then walk over to Hank
    const woke = t.core.snapshot().players.find((p) => p.id === kip);
    expect(Math.hypot((woke?.x ?? 0) - n.x, (woke?.z ?? 0) - n.z)).toBeGreaterThan(5);
    // Walk over to Hank round the stems (a gap narrower than you is a wall), a running step at a time (the server
    // caps speed).
    const via =
      planRoutes(
        [
          { x: woke?.x ?? 0, z: woke?.z ?? 0 },
          { x: n.x + 1, z: n.z },
        ],
        COLLIDERS,
        0.35,
      ).legs[0] ?? [];
    for (let i = 0; i < 600; i++) {
      const me = t.core.snapshot().players.find((p) => p.id === kip);
      const h = t.core.npcPose();
      const to = via[0] ?? { x: h.x + 1, z: h.z };
      const d = Math.hypot(to.x - (me?.x ?? 0), to.z - (me?.z ?? 0));
      if (d < 0.5) {
        if (!via.shift()) break;
        continue;
      }
      const step = Math.min(1, d);
      t.clock.advance(200);
      t.core.move(kip, {
        type: 'move',
        v: 1,
        msgId: `mv-hank-${i}`,
        seqAck: 0,
        rotY: 0,
        y: 0,
        x: (me?.x ?? 0) + ((to.x - (me?.x ?? 0)) / d) * step,
        z: (me?.z ?? 0) + ((to.z - (me?.z ?? 0)) / d) * step,
      });
    }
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

describe('solid tents (Azia: nobody passes through things but ghosts)', () => {
  // Kip's dome stands at (60, 40). A step from 2 m behind it into the middle of its back box.
  const box = () => {
    const b = tentColliders([{ x: 60, z: 40, shape: 'dome' }], RULES.shapes)[0];
    if (b?.kind !== 'box') throw new Error('no tent box');
    const back = { x: b.x - Math.sin(b.rotY) * -2, z: b.z - Math.cos(b.rotY) * -2 };
    return { b, back };
  };
  const stepIn = (t: ReturnType<typeof camped>['t'], id: string, k: string) => {
    const { b, back } = box();
    t.core.restore(id, 'x', { x: back.x, y: heightAt(back.x, back.z), z: back.z, rotY: 0 });
    t.clock.advance(1_000);
    const p = t.core.move(id, {
      type: 'move',
      v: 1,
      msgId: `mv-tent-${k}`,
      seqAck: 0,
      x: b.x,
      y: heightAt(b.x, b.z),
      z: b.z,
      rotY: 0,
    })?.pose;
    return Math.hypot((p?.x ?? b.x) - b.x, (p?.z ?? b.z) - b.z);
  };
  const near = (t: ReturnType<typeof camped>['t'], name: string) => {
    const { back } = box();
    return t.settle(name, back.x, back.z);
  };

  it("someone else's tent stops you; so does your own back wall", () => {
    const { t, kip } = camped();
    expect(stepIn(t, near(t, 'Wren'), 'wren')).toBeGreaterThan(0.3);
    expect(stepIn(t, kip, 'kip')).toBeGreaterThan(0.3);
  });

  it('a ghost walks through it', () => {
    const { t } = camped();
    const wren = near(t, 'Wren');
    t.core.ghosts.die(wren, 'starved', box().back);
    expect(stepIn(t, wren, 'ghost')).toBeLessThan(1e-6);
  });

  it("a claim waiting for dawn isn't solid", () => {
    const t = town();
    const kip = t.settle('Kip', 60, 40);
    t.act(kip, { type: 'pitch', x: 60, z: 40, shape: 'dome', colour: '#c06040' });
    expect(t.core.camps.of(kip)?.tent).toBeUndefined();
    expect(stepIn(t, near(t, 'Wren'), 'claim')).toBeLessThan(1e-6);
  });

  it('you sleep on the bedroll inside, and wake at the door, facing out, free to walk off', () => {
    const { t, kip } = camped();
    t.act(kip, { type: 'sleep' });
    const bed = bedPose({ x: 60, z: 40, shape: 'dome' }, RULES.shapes);
    const inBed = t.sql.one<{ x: number; z: number }>('SELECT x, z FROM players WHERE id = ?', kip);
    expect(Math.hypot((inBed?.x ?? 0) - bed.x, (inBed?.z ?? 0) - bed.z)).toBeLessThan(1e-6);
    t.core.leave(kip);
    t.online.delete(kip);
    t.clock.advance(8 * HOUR);
    t.settle('Kip', 60, 40);
    const door = doorPose({ x: 60, z: 40, shape: 'dome' }, RULES.shapes);
    const me = t.core.snapshot().players.find((p) => p.id === kip);
    expect(me).toEqual(expect.objectContaining({ x: door.x, z: door.z, rotY: door.rotY }));
    // One step on, the way you face (forward is (−sin, −cos)): nothing holds you.
    t.clock.advance(500);
    const to = { x: door.x - Math.sin(door.rotY), z: door.z - Math.cos(door.rotY) };
    const p = t.core.move(kip, {
      type: 'move',
      v: 1,
      msgId: 'mv-out',
      seqAck: 0,
      ...to,
      y: heightAt(to.x, to.z),
      rotY: door.rotY,
    });
    expect(p?.pose).toEqual(expect.objectContaining(to));
  });

  it('a tent taken down at final death stops being solid', () => {
    const { t, kip } = camped();
    const wren = near(t, 'Wren');
    expect(stepIn(t, wren, 'before')).toBeGreaterThan(0.3);
    t.core.ghosts.die(kip, 'starved', { x: 60, z: 40 });
    t.clock.advance(6 * 24 * HOUR);
    t.core.tick();
    expect(t.core.camps.of(kip)).toBeUndefined();
    expect(stepIn(t, wren, 'after')).toBeLessThan(1e-6);
  });
});

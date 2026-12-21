// Hank walks to a new settler with the knife (survival.md §16.7 step 6): after a while in town he comes over, follows
// them if they move, hands it over with his usual opener, and walks home when the talk ends. He gives up in time,
// never comes for a settler who has one, and a restart mid-walk carries on.
import { describe, expect, it, vi } from 'vitest';
import { KNIFE_VISIT, SIM_CONFIG } from '../../src/sim/config.ts';
import { standPoint, visitStep } from '../../src/sim/errand.ts';
import { makeTown, reply } from './harness.ts';
import { nearestOpen } from '../../src/core/collide.ts';
import { COLLIDERS, PLAYER_RADIUS } from '../../shared/colliders.ts';

// Lets the replies and greetings in flight finish. setImmediate, not setTimeout(0): timers wait at least 1 ms each,
// which made the half-second walks below (~640 ticks) take 10 s on their own; a tick itself is ~1 ms.
const settle = async () => {
  for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r));
};

function town(opts: Parameters<typeof makeTown>[0] = {}) {
  return makeTown({ busy: {}, script: async () => reply({ say: 'Here. Take it.', intent: false }), ...opts });
}
type Town = ReturnType<typeof town>;

/** A spot `m` metres from Hank, toward the middle of the hollow (inside the world). */
function awayFromHank(t: Town, m: number) {
  const n = t.core.npcPose('hank');
  return { x: n.x + (n.x > 0 ? -m : m), z: n.z };
}

/** Advance in ticks for `ms` (each a full sim tick, `stepMs` apart), letting greetings settle. */
async function run(t: Town, ms: number, stepMs: number = SIM_CONFIG.tickMs) {
  for (let left = ms; left > 0; left -= stepMs) {
    t.clock.advance(Math.min(stepMs, left));
    t.core.tick();
    await settle();
  }
}
const MIN = 60_000;

/** Welcomed already, with a claim a little way off: the knife visit's turn (the welcome is welcome.test.ts). */
function settled(t: Town, playerId: string, at: { x: number; z: number }) {
  t.sql.run("INSERT OR REPLACE INTO meta (key, value) VALUES (?, '0')", `welcomed:${playerId}`);
  t.core.camps.claim(playerId, { x: at.x, z: at.z + 6, shape: 'dome', colour: '#c06040' });
  return playerId;
}

const visit = (t: Town) => {
  const e = t.core.errands.get('hank');
  return e?.kind === 'visit' ? e : undefined;
};

describe('what a visit does each tick (pure)', () => {
  const k = { greetM: 6, retargetM: 4, retargetEveryMs: 10_000, maxReplans: 8, giveUpMs: 180_000 };
  const base = { arrived: false, chasing: false, visitMs: 0, walkMs: 0, gapM: 30, movedM: 0, replans: 0 };
  it('the first walk always finishes, however long; arrived and close: greet', () => {
    expect(visitStep({ ...base, visitMs: 600_000, walkMs: 600_000 }, k)).toBe('wait');
    expect(visitStep({ ...base, arrived: true, visitMs: 600_000, gapM: 5 }, k)).toBe('greet');
  });
  it('they moved on: re-plan, not more often than every retargetEveryMs, at most maxReplans times', () => {
    expect(visitStep({ ...base, movedM: 5, walkMs: 9_999 }, k)).toBe('wait');
    expect(visitStep({ ...base, movedM: 5, walkMs: 10_000 }, k)).toBe('replan');
    expect(visitStep({ ...base, movedM: 3, walkMs: 60_000 }, k)).toBe('wait');
    expect(visitStep({ ...base, arrived: true, gapM: 9, walkMs: 10_000 }, k)).toBe('replan'); // there, they're not
    expect(visitStep({ ...base, chasing: true, movedM: 5, walkMs: 10_000, replans: 8 }, k)).toBe('give_up');
  });
  it('chasing past giveUpMs: give up (but never while standing with them)', () => {
    expect(visitStep({ ...base, chasing: true, visitMs: 180_001 }, k)).toBe('give_up');
    expect(visitStep({ ...base, chasing: true, visitMs: 179_999 }, k)).toBe('wait');
    expect(visitStep({ ...base, arrived: true, chasing: true, visitMs: 999_999, gapM: 2 }, k)).toBe('greet');
  });
});

describe('where Hank stands (pure)', () => {
  it('a little short of the player, on his side; already that close: where he is', () => {
    expect(standPoint({ x: 10, z: 0 }, { x: 0, z: 0 }, 1.5)).toEqual({ x: 1.5, z: 0 });
    expect(standPoint({ x: 1, z: 0 }, { x: 0, z: 0 }, 1.5)).toEqual({ x: 1, z: 0 });
  });
});

describe('Hank brings the knife (server)', () => {
  it('after a while in town he walks over, gives it in his opener, and goes home when the talk ends', async () => {
    const t = town();
    const kip = settled(t, t.joinAt('Kip', awayFromHank(t, 30)), awayFromHank(t, 30));
    await run(t, KNIFE_VISIT.afterMs - SIM_CONFIG.tickMs);
    expect(visit(t)).toBeUndefined(); // the welcome and the tent first
    await run(t, 2 * SIM_CONFIG.tickMs);
    const e = visit(t);
    expect(e?.playerId).toBe(kip);
    expect(e?.leg).toBe('out');
    // The snapshot carries the walk with no seat: clients stand him at the end of it.
    const wire = t.core.snapshot().npcs.find((n) => n.id === 'hank')?.errand;
    expect(wire?.path.length).toBeGreaterThan(1);
    expect(wire?.seat).toBeUndefined();

    await run(t, 40_000); // 30 m at walking pace
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
    const toKip = t.sent.filter((x) => x.to === kip && x.m.type === 'survival').map((x) => x.m);
    expect(toKip.at(-1)).toMatchObject({
      from: 'hank',
      events: [{ kind: 'gift', item: 'knife' }],
    });
    expect(t.openers().at(-1)?.text).toBe('Here. Take it.');
    expect(visit(t)?.leg).toBe('out'); // stays while they talk

    await run(t, SIM_CONFIG.npc.conversationLeaseMs + 10_000, 30_000);
    expect(visit(t)?.leg === 'home' || visit(t) === undefined).toBe(true);
    await run(t, 60_000);
    expect(t.core.errands.get('hank')).toBeUndefined(); // home: his route walks on
    expect(t.core.snapshot().npcs.find((n) => n.id === 'hank')?.pausedAt).toBeNull();
    await run(t, 30 * MIN, MIN);
    expect(visit(t)).toBeUndefined(); // once: nothing owed any more
  });

  it('follows a settler who moves; goes home if they leave', async () => {
    const t = town();
    const p0 = awayFromHank(t, 30);
    const kip = settled(t, t.joinAt('Kip', p0), p0);
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    const first = visit(t);
    expect(first).toBeDefined();
    // Kip walks off 10 m (legal pace), away from Hank.
    const dir = Math.sign(p0.x - t.core.npcPose('hank').x) || 1;
    for (let i = 1; i <= 20; i++) {
      t.clock.advance(250);
      t.core.move(kip, {
        type: 'move',
        v: 1,
        msgId: `w${i}`,
        seqAck: 0,
        x: p0.x + dir * i * 0.5,
        y: 0,
        z: p0.z,
        rotY: 0,
      });
    }
    await run(t, KNIFE_VISIT.retargetEveryMs + SIM_CONFIG.tickMs);
    const again = visit(t);
    expect(again?.since).toBe(first?.since); // the same visit, re-planned
    // Heading for where Kip is now, not where Kip was.
    expect(Math.abs((again?.face.x ?? 0) - (first?.face.x ?? 0))).toBeGreaterThan(KNIFE_VISIT.retargetM);

    // Kip leaves the hollow's reach (offline): he just goes home.
    t.core.leave(kip);
    t.online.delete(kip);
    await run(t, SIM_CONFIG.tickMs);
    expect(visit(t)?.leg ?? 'home').toBe('home');
  });

  it('a deleted account: he walks home, and no errand names the player', async () => {
    const t = town();
    const kip = settled(t, t.joinAt('Kip', awayFromHank(t, 30)), awayFromHank(t, 30));
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    expect(visit(t)?.leg).toBe('out');
    t.core.leave(kip);
    t.online.delete(kip);
    t.core.forgetPlayerErrands(kip);
    expect(visit(t)?.leg ?? 'home').toBe('home');
    expect(t.core.errands.all().some((e) => e.playerId === kip)).toBe(false);
    t.sql.run('DELETE FROM npc_errands WHERE player_id = ?', kip); // what account delete does next: nothing left
    await run(t, 5 * MIN);
    expect(visit(t)).toBeUndefined(); // home, and back on his day
  });

  it('a long first walk always finishes (no give-up), and he gives the knife', async () => {
    const t = town();
    const n = t.core.npcPose('hank');
    // Far across the hollow: more than giveUpMs at his walking pace.
    const far = { x: n.x > 0 ? -105 : 105, z: n.z > 0 ? -235 : 235 };
    const kip = settled(t, t.joinAt('Kip', far), far);
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    const e = visit(t);
    expect((e?.arriveAt ?? 0) - (e?.startedAt ?? 0)).toBeGreaterThan(KNIFE_VISIT.giveUpMs);
    await run(t, (e?.arriveAt ?? 0) - t.clock.now() + 2 * SIM_CONFIG.tickMs, 30_000);
    // Only the last tick or two come after he arrives, and the greeting does real async work: wait for it, don't
    // count turns of the event loop (main went red on a slow runner).
    await vi.waitFor(() => expect(t.core.survival.carries(kip, 'knife')).toBe(1));
  });

  // (A settler who walks up to him gets it from the opener as before: survival-server.test.ts.)
  it('never for a settler who has a knife, one under care, or one he just talked with', async () => {
    const has = town();
    const mo = settled(has, has.joinAt('Mo', awayFromHank(has, 30)), awayFromHank(has, 30));
    const p = has.core.survival.get(mo);
    has.core.survival.save(
      mo,
      { ...p, bag: { ...p.bag, items: [{ item: 'knife', qty: 1 }] } },
      has.clock.now(),
    );
    await run(has, KNIFE_VISIT.afterMs * 2, 30_000);
    expect(visit(has)).toBeUndefined();

    const care = town();
    const kip = settled(care, care.joinAt('Kip', awayFromHank(care, 30)), awayFromHank(care, 30));
    care.sql.run(
      `INSERT INTO wellbeing_alerts (id, at, player_id, player_name, npc_id, text, context, source)
       VALUES ('al-1', ?, ?, 'Kip', 'hank', '(test)', '[]', 'model')`,
      care.clock.now(),
      kip,
    );
    await run(care, KNIFE_VISIT.afterMs * 2, 30_000);
    expect(visit(care)).toBeUndefined();

    const talked = town();
    const bo = talked.join('Bo', 2);
    settled(talked, bo, talked.core.npcPose('hank'));
    await talked.talk(bo, 'Hello, Hank.');
    await run(talked, KNIFE_VISIT.afterMs * 2, 30_000);
    expect(visit(talked)).toBeUndefined(); // they've met; later, if it's still owed
  });

  it('a restart mid-walk carries on: same walk, and the knife on arrival', async () => {
    const t = town();
    const spot = awayFromHank(t, 30);
    const kip = settled(t, t.joinAt('Kip', spot), spot);
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    const before = visit(t);
    expect(before).toBeDefined();
    await run(t, 5_000);
    const mid = t.core.npcPose('hank');

    const t2 = town({ sql: t.sql, start: t.clock.now() });
    expect(t2.core.errands.get('hank')).toEqual(before);
    const back = t2.core.npcPose('hank');
    expect(Math.hypot(back.x - mid.x, back.z - mid.z)).toBeLessThan(0.01);
    t2.joinAt('Kip', spot);
    await run(t2, 40_000);
    expect(t2.core.survival.carries(kip, 'knife')).toBe(1);
  });
});

/** A spot ~30 m from Hank on open ground (a settler can't stand inside a stem). */
function openAwayFromHank(t: Town) {
  const a = awayFromHank(t, 30);
  return nearestOpen(a.x, a.z, PLAYER_RADIUS, COLLIDERS) ?? a;
}

describe('the talk after the knife (PM, 2026-12-17: Hank jumped ~41 m mid-talk)', () => {
  it('a 3-turn talk after the knife: he stays put, paused, facing them, and every line reaches him', async () => {
    const t = town();
    const kip = settled(t, t.joinAt('Kip', openAwayFromHank(t)), openAwayFromHank(t));
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    await run(t, 40_000);
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
    const at = t.core.npcPose('hank');
    const me = t.core.snapshot().players[0]!;
    expect(Math.hypot(at.x - me.x, at.z - me.z)).toBeLessThan(3.2); // close enough to talk to, not just to greet
    for (let i = 0; i < 3; i++) {
      await t.talk(
        kip,
        `Thank you. Line ${i}: how long have you kept this knife, and where did it come from?`,
      );
      await run(t, 5_500, 500); // a typist's pause, ticking
      const now = t.core.npcPose('hank');
      expect(Math.hypot(now.x - at.x, now.z - at.z)).toBeLessThan(0.5);
      expect(t.core.snapshot().npcs.find((n) => n.id === 'hank')?.pausedAt).not.toBeNull();
    }
    expect(
      t.sent.filter((s) => s.to === kip && s.m.type === 'error').map((s) => (s.m as { code: string }).code),
    ).toEqual([]);
  });

  it('when the talk ends he walks back from where he stands, never snapping to his route', async () => {
    const t = town();
    const kip = settled(t, t.joinAt('Kip', openAwayFromHank(t)), openAwayFromHank(t));
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    await run(t, 40_000);
    await t.talk(kip, 'Thank you for this.');
    const at = t.core.npcPose('hank');
    let last = at;
    // Every half second from here until well after the walk home: never a jump.
    for (let ms = 0; ms < SIM_CONFIG.npc.conversationLeaseMs + 120_000; ms += 500) {
      await run(t, 500, 500);
      const p = t.core.npcPose('hank');
      // A snap is tens of metres; route legs round trees walk a little quicker (src/sim/paths.ts), so 5 m per 0.5 s.
      expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(5);
      last = p;
    }
  });

  it('caught up with on his walk home: typing stops him, he holds for a 3-turn talk, then walks home from there', async () => {
    const t = town();
    const spot = openAwayFromHank(t);
    const kip = settled(t, t.joinAt('Kip', spot), spot);
    await run(t, KNIFE_VISIT.afterMs + SIM_CONFIG.tickMs);
    await run(t, 40_000);
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
    // Kip steps away without answering: the opener's talk ends and Hank sets off home.
    let me = { ...t.core.snapshot().players[0]! };
    const away = (k: number) => {
      const h = t.core.npcPose('hank');
      const d = Math.hypot(me.x - h.x, me.z - h.z) || 1;
      return { x: me.x + ((me.x - h.x) / d) * k, z: me.z + ((me.z - h.z) / d) * k };
    };
    const step = (to: { x: number; z: number }, i: number) => {
      t.clock.advance(250);
      me = { ...me, x: to.x, z: to.z };
      t.core.move(kip, { type: 'move', v: 1, msgId: `k${i}`, seqAck: 0, x: to.x, y: 0, z: to.z, rotY: 0 });
    };
    for (let i = 0; i < 8; i++) step(away(1), i);
    await run(t, 10_000);
    expect(t.core.errands.get('hank')?.leg).toBe('home');
    // Kip catches him up (open ground), then starts typing.
    for (let i = 0; i < 80; i++) {
      const h = t.core.npcPose('hank');
      const d = Math.hypot(h.x - me.x, h.z - me.z);
      if (d <= 2) break;
      const k = Math.min(1, d - 1.5);
      step(
        nearestOpen(me.x + ((h.x - me.x) / d) * k, me.z + ((h.z - me.z) / d) * k, PLAYER_RADIUS, COLLIDERS) ??
          me,
        100 + i,
      );
      t.core.tick();
    }
    t.core.typing(kip, 'hank');
    const at = t.core.npcPose('hank');
    for (let i = 0; i < 3; i++) {
      await run(t, 5_500, 500);
      t.core.typing(kip, 'hank');
      await t.talk(
        kip,
        `Line ${i}: I wanted to ask you properly about the knife, and where you learned to keep it sharp.`,
      );
      const now = t.core.npcPose('hank');
      expect(Math.hypot(now.x - at.x, now.z - at.z)).toBeLessThan(0.5);
    }
    expect(
      t.sent.filter((s) => s.to === kip && s.m.type === 'error').map((s) => (s.m as { code: string }).code),
    ).toEqual([]);
    // Kip leaves; Hank walks home from where he stands: never a jump, and home in the end.
    for (let i = 0; i < 10; i++) step(away(1), 300 + i);
    let last = t.core.npcPose('hank');
    for (let ms = 0; ms < 180_000; ms += 500) {
      await run(t, 500, 500);
      const p = t.core.npcPose('hank');
      expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(5);
      last = p;
    }
    expect(t.core.errands.get('hank')).toBeUndefined();
  });
});

// The first session's lessons: the pure rules, then a new arrival walking through the frog's part on the server.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { newArrivalLook } from '../../shared/settler.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { advance, startLessons, viewOf, type LessonState } from '../../src/sim/first-session.ts';
import { nodeSql } from '../../tools/sim/node-sql.ts';
import { makeTown, reply } from './harness.ts';

type Of<T extends ServerMessage['type']> = Extract<ServerMessage, { type: T }>;
const report = (s: LessonState, what: 'view' | 'tentInspected' | 'mapOpened' | 'mapClosed', atHome = true) =>
  advance(s, { kind: 'report', step: s.step, what, atHome });

describe('lesson rules', () => {
  it('forward, left and right tick in any order; then the frog moves on', () => {
    let s = startLessons();
    s = advance(s, { kind: 'moved', forwardM: 0, turnRad: -1 });
    expect(viewOf(s)?.ticks).toEqual([
      { id: 'forward', done: false },
      { id: 'left', done: false },
      { id: 'right', done: true },
    ]);
    s = advance(s, { kind: 'moved', forwardM: -5, turnRad: 1 }); // walking backwards counts for nothing
    s = advance(s, { kind: 'moved', forwardM: 2, turnRad: 0 });
    expect(s.step).toBe('view');
  });

  it('a late or misplaced report changes nothing; the tent only counts from beside it', () => {
    const home: LessonState = { ...startLessons(), step: 'home' };
    expect(report(home, 'view')).toBe(home);
    expect(report(home, 'tentInspected', false)).toBe(home);
    expect(advance(home, { kind: 'report', step: 'view', what: 'view', atHome: true })).toBe(home);
    expect(report(home, 'tentInspected').step).toBe('map');
  });

  it('Hank’s part follows the server’s own results, and a miss gets a word', () => {
    let s: LessonState = { ...startLessons(), step: 'findHank' };
    expect(advance(s, { kind: 'cooked' })).toBe(s);
    for (const [kind, step] of [
      ['met', 'track'],
      ['nearPrey', 'hunt'],
      ['missed', 'hunt'],
      ['hunted', 'cook'],
      ['cooked', 'eat'],
      ['ate', 'findBagel'],
    ] as const) {
      s = advance(s, { kind });
      expect(s.step).toBe(step);
      if (kind === 'missed') expect(viewOf(s)?.say?.sayId).toBe('miss-1');
    }
    expect(viewOf(s)?.marker).toEqual({ npc: 'bagel' });
  });

  it('the map must be opened, then closed; skip ends it from anywhere', () => {
    let s: LessonState = { ...startLessons(), step: 'map' };
    expect(report(s, 'mapClosed')).toBe(s);
    s = report(s, 'mapOpened');
    expect(viewOf(s)?.say?.sayId).toBe('map-found');
    expect(report(s, 'mapClosed').step).toBe('findHank');
    expect(viewOf(advance(startLessons(), { kind: 'skip' }))).toBeNull();
  });
});

describe('a new arrival and the frog (server)', () => {
  function town(sql = nodeSql()) {
    const t = makeTown({
      busy: {},
      script: async () => reply({ say: 'Evening.', intent: false }),
      firstSettler: true,
      newArrival: true,
      sql,
    });
    const card = (id: string) =>
      (t.sent.filter((s) => s.to === id && s.m.type === 'lesson').at(-1)?.m as Of<'lesson'> | undefined)
        ?.lesson;
    return { ...t, card };
  }
  const settle = (t: ReturnType<typeof town>) => {
    const kip = t.join('kip');
    t.core.settle(kip, {
      type: 'settle',
      v: 1,
      msgId: 's-0001',
      seqAck: 0,
      settler: { name: 'Kip', driftedFrom: '', leavingBehind: '', look: newArrivalLook() },
    });
    return kip;
  };

  it('starts at once, follows real movement, and resumes where it was after a restart', () => {
    const sql = nodeSql();
    const t = town(sql);
    const kip = settle(t);
    expect(t.card(kip)).toMatchObject({ step: 'move', say: { speaker: 'frog' } });
    let at = t.sql.one<{ x: number; z: number; rot_y: number }>(
      'SELECT x, z, rot_y FROM players WHERE id = ?',
      kip,
    )!;
    let yaw = at.rot_y;
    const move = (turn: number, step: number) => {
      yaw += turn;
      at = { ...at, x: at.x - Math.sin(yaw) * step, z: at.z - Math.cos(yaw) * step };
      t.clock.advance(250);
      t.core.move(kip, {
        type: 'move',
        v: 1,
        msgId: `m${t.clock.now()}`,
        seqAck: 0,
        x: at.x,
        y: 0,
        z: at.z,
        rotY: yaw,
      });
    };
    for (let i = 0; i < 4; i++) move(0.2, 0); // left
    for (let i = 0; i < 8; i++) move(-0.2, 0); // right
    expect(
      t
        .card(kip)
        ?.ticks.filter((x) => x.done)
        .map((x) => x.id),
    ).toEqual(['left', 'right']);
    for (let i = 0; i < 3; i++) move(0, 0.5);
    expect(t.card(kip)?.step).toBe('view');

    const again = town(sql);
    expect(again.core.lessons.view(kip)?.step).toBe('view');
  });

  it('Hank comes over when they are near, gives the knife once, and no one else visits', () => {
    const t = town();
    const kip = settle(t);
    t.sql.run('UPDATE lessons SET state = ?', JSON.stringify({ ...startLessons(), step: 'findHank' }));
    t.core.lessons.forget(kip);
    const stand = (m: number) => {
      t.core.restore(kip, 'Kip', { x: 0, y: 0, z: 0, rotY: 0 });
      const now = t.core.npcPose('hank'); // wherever he has got to
      Object.assign((t.core as unknown as { live: Map<string, object> }).live.get(kip)!, {
        x: now.x + m,
        z: now.z,
      });
    };
    stand(40);
    t.core.tick();
    expect(t.core.errands.get('hank')).toBeUndefined(); // not noticed yet
    t.clock.advance(SIM_CONFIG.tickMs);
    stand(8);
    t.core.tick();
    expect(t.card(kip)?.say?.sayId).toBe('hank-notice');
    t.clock.advance(SIM_CONFIG.tickMs);
    stand(1);
    t.core.tick();
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
    expect(t.card(kip)).toMatchObject({ step: 'track', say: { speaker: 'hank' } });
  });

  it('skip ends the lessons and keeps the knife', () => {
    const t = town();
    const kip = settle(t);
    t.core.lessonSkip(kip);
    expect(t.card(kip)).toBeNull();
    expect(t.core.survival.carries(kip, 'knife')).toBe(1);
  });
});

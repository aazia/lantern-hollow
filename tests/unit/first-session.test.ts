// The first session's lessons: the pure rules, then a new arrival walking through the frog's part on the server.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { defaultLook } from '../../shared/settler.ts';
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
      settler: { name: 'Kip', driftedFrom: '', leavingBehind: '', look: defaultLook() },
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

  it('skip ends the lessons', () => {
    const t = town();
    const kip = settle(t);
    t.core.lessonSkip(kip);
    expect(t.card(kip)).toBeNull();
  });
});

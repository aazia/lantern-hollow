// The first session's tutorial (docs/design/drafts/first-session-v1.md): the pure steps, then the whole thing on the
// server without graphics.
import { describe, expect, it } from 'vitest';
import type { ServerMessage } from '../../shared/messages.ts';
import { LESSON_IMAGES, LessonView, type LessonReport } from '../../shared/lessons.ts';
import OBJECTIVES from '../../content/cast/onboarding/objectives.json' with { type: 'json' };
import { itemSpans } from '../../shared/item-names.ts';
import { newArrivalLook } from '../../shared/settler.ts';
import {
  advance,
  LessonState,
  pairCandidates,
  startLessons,
  viewOf,
  type LessonEvent,
} from '../../src/sim/first-session.ts';
import { SIM_CONFIG } from '../../src/sim/config.ts';
import { FEATURES } from '../../src/sim/features.ts';
import { makeTown, reply } from './harness.ts';

const run = (s: LessonState, ...events: LessonEvent[]) => events.reduce(advance, s);
const report = (s: LessonState, what: LessonReport): LessonState =>
  advance(s, { kind: 'report', step: s.step, what });
const moved = (forwardM: number, turnRad: number): LessonEvent => ({ kind: 'moved', forwardM, turnRad });

describe('the tutorial steps', () => {
  it('asks for walking and both turns, in any order', () => {
    const s = run(startLessons(), moved(0, 1), moved(3, 0));
    expect(viewOf(s)?.ticks.map((t) => t.done)).toEqual([true, true, false]);
    expect(run(s, moved(0, -1)).step).toBe('view');
  });

  it('runs view, map, Simone, pick, bag, the pair, the offer and the frog, then ends', () => {
    let s: LessonState = run(startLessons(), moved(2, 1), moved(0, -1));
    s = report(s, 'view');
    s = report(s, 'mapClosed'); // closing what was never opened does nothing
    expect(s.step).toBe('map');
    s = report(report(s, 'mapOpened'), 'mapClosed');
    s = run(s, { kind: 'noticed' }, { kind: 'met' });
    s = run(s, { kind: 'grew', spots: [{ id: 'lesson-demo', species: 'glowcap', x: 0, z: 0 }] });
    s = run(s, { kind: 'picked', spotId: 'lesson-demo', pair: 0 });
    expect(s.step).toBe('bag');
    s = report(report(s, 'bagOpened'), 'bagClosed');
    s = run(s, { kind: 'picked', pair: 1 });
    expect(viewOf(s)?.count).toEqual({ n: 1, of: 2 });
    s = run(s, { kind: 'picked', pair: 2 });
    expect(s.step).toBe('offer');
    expect(run(s, { kind: 'picked', pair: 0 }).step).toBe('pair'); // dropped them both: look again
    s = run(s, { kind: 'offered' });
    expect(viewOf(s)?.say?.speaker).toBe('frog');
    expect(report(s, 'dialogueClosed').step).toBe('done');
  });

  it('can be skipped from anywhere', () => {
    expect(viewOf(run(startLessons(), { kind: 'skip' }))).toBeNull();
  });
});

describe('item names in speech', () => {
  it('finds whole names, plural too, and the longer one first', () => {
    const items = [
      { item: 'lacepipe', name: 'Lacepipe' },
      { item: 'glowcap', name: 'cap' },
      { item: 'redcap', name: 'red cap' },
    ];
    const text = 'Two **lacepipes** and a red cap, not a capcrab.';
    expect(itemSpans(text, items).map((s) => [text.slice(s.start, s.end), s.item])).toEqual([
      ['lacepipes', 'lacepipe'],
      ['red cap', 'redcap'],
    ]);
  });
});

function town() {
  const t = makeTown({
    newArrival: true,
    firstSettler: true,
    features: FEATURES,
    busy: {},
    script: async () => reply({ say: 'Evening.', intent: false }),
  });
  const card = (playerId: string) =>
    (
      t.sent.filter((s) => s.to === playerId && s.m.type === 'lesson').at(-1)?.m as
        Extract<ServerMessage, { type: 'lesson' }> | undefined
    )?.lesson;
  const last = <T extends ServerMessage['type']>(playerId: string, type: T) =>
    t.sent.filter((s) => s.to === playerId && s.m.type === type).at(-1)?.m as
      Extract<ServerMessage, { type: T }> | undefined;
  return { ...t, card, last };
}

describe('the tutorial on the server', () => {
  it('Simone comes over, the mushrooms are there, one is offered once, and two townsfolk then meet', () => {
    const t = town();
    const kip = t.join('kip');
    t.core.settle(kip, {
      type: 'settle',
      v: 1,
      msgId: 's-1',
      seqAck: 0,
      settler: { name: 'Kip', driftedFrom: '', leavingBehind: '', look: newArrivalLook() },
    });
    expect(t.card(kip)?.step).toBe('move');

    const live = () => (t.core as unknown as { live: Map<string, { x: number; z: number }> }).live.get(kip)!;
    const go = (p: { x: number; z: number }) => Object.assign(live(), { x: p.x, z: p.z });
    const tick = () => {
      t.clock.advance(SIM_CONFIG.tickMs);
      t.core.tick();
    };
    let n = 0;
    const id = () => `m-${++n}`;
    const send = (what: LessonReport, step = t.card(kip)!.step) =>
      t.core.lessonReport(kip, {
        type: 'lessonReport',
        v: 1,
        msgId: id(),
        seqAck: 0,
        step,
        what,
      });
    const act = (action: object) =>
      t.core.act(kip, { type: 'act', v: 1, msgId: id(), seqAck: 0, action } as never);
    const offer = () =>
      t.core.offer(kip, { type: 'offer', v: 1, msgId: id(), seqAck: 0, npcId: 'simone', item: 'lacepipe' });
    const her = () => t.core.npcPose('simone');
    const spots = () => t.last(kip, 'fungi')!.spots.filter((s) => s.id.startsWith('lesson-'));
    const pick = () => {
      const s = spots()[0]!;
      go(s.at);
      act({ type: 'pick', spotId: s.id });
    };

    // The frog's three.
    t.sql.run('UPDATE lessons SET state = ?', JSON.stringify({ ...startLessons(), step: 'view' }));
    t.core.lessons.forget(kip);
    send('view', 'view');
    send('mapOpened');
    send('mapClosed');
    expect(t.card(kip)).toMatchObject({ step: 'findSimone', marker: { npc: 'simone' } });

    go({ x: her().x + 8, z: her().z });
    tick();
    expect(t.card(kip)?.say?.sayId).toBe('simone-notice');
    tick(); // she walks up to them
    expect(t.card(kip)?.step).toBe('pick');
    expect(spots().map((s) => s.species)).toEqual(['glowcap']);
    pick();
    expect(t.card(kip)?.step).toBe('bag');
    send('bagOpened');
    send('bagClosed');
    expect(t.card(kip)).toMatchObject({ step: 'pair', count: { n: 0, of: 2 } });
    expect(t.last(kip, 'requests')?.open).toEqual([{ npcId: 'simone', item: 'lacepipe', qty: 1 }]);
    expect(spots()).toHaveLength(2);

    pick();
    go(her());
    offer();
    expect(t.last(kip, 'error')?.reason).toBe('find both first');
    pick();
    expect(t.card(kip)?.step).toBe('offer');
    go({ x: her().x + 20, z: her().z });
    offer();
    expect(t.last(kip, 'error')?.reason).toBe('too far');
    go(her());
    offer();
    offer();
    expect(t.core.survival.carries(kip, 'lacepipe')).toBe(1);
    expect(t.last(kip, 'npcLines')?.lines).toHaveLength(2);
    expect(t.last(kip, 'requests')).toMatchObject({ open: [], together: ['simone'] });

    t.core.together(kip, { type: 'together', v: 1, msgId: id(), seqAck: 0, npcId: 'simone' });
    expect(t.core.survival.carries(kip, 'lacepipe')).toBe(1);
    expect(t.card(kip)?.step).toBe('farewell');
    send('dialogueClosed');
    expect(t.card(kip)).toBeNull();
    const meeting = t.core.errands.all().filter((e) => e.kind === 'meet');
    expect(meeting).toHaveLength(2);
    expect(meeting[0]?.with).toBe(meeting[1]?.npcId);
    for (let i = 0; i < 2000 && t.core.errands.all().some((e) => e.kind === 'meet' && e.leg === 'out'); i++)
      tick();
    expect(t.core.errands.all().filter((e) => e.kind === 'meet' && e.leg === 'out')).toHaveLength(0);
  });
});

describe('where the pair of mushrooms grows', () => {
  it('the candidates are many, distinct and the same every time; the first sixteen are the original ring', () => {
    const at = { x: -7.5, z: 112 };
    const a = pairCandidates(at);
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(new Set(a.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`)).size).toBe(a.length);
    expect(pairCandidates(at)).toEqual(a);
    expect(a.slice(0, 16).map((p) => p.key)).toEqual([...Array(16).keys()]);
  });

  it('a pond in the glade, and most of the first ring blocked, still leaves two spots', () => {
    const t = town();
    const kip = t.join('kip');
    t.core.settle(kip, {
      type: 'settle',
      v: 1,
      msgId: 's-1',
      seqAck: 0,
      settler: { name: 'Kip', driftedFrom: '', leavingBehind: '', look: newArrivalLook() },
    });
    const core = t.core as unknown as {
      solid: unknown[];
      live: Map<string, { x: number; z: number }>;
      lessonGrow(id: string): void;
    };
    Object.assign(core.live.get(kip)!, { x: -7.5, z: 112 });
    // visuals' pond (3.57 x 2.51 at -13.5, 112.5), and fifteen of the sixteen first candidates taken by something
    const blocked = pairCandidates({ x: -7.5, z: 112 })
      .slice(0, 16)
      .filter((p) => p.key !== 3)
      .map((p) => ({ kind: 'circle', x: p.x, z: p.z, r: 1.5 }));
    core.solid = [
      ...core.solid,
      { kind: 'box', x: -13.5, z: 112.5, hw: 1.785, hd: 1.255, rotY: 0 },
      ...blocked,
    ];
    t.sql.run('UPDATE lessons SET state = ?', JSON.stringify({ ...startLessons(), step: 'pair' }));
    t.core.lessons.forget(kip);
    core.lessonGrow(kip);
    const spots = t.last(kip, 'fungi')!.spots.filter((s) => s.id.startsWith('lesson-pair'));
    expect(spots).toHaveLength(2);
  });
});

describe('a settler with no tent standing', () => {
  const farewell = (homeless: boolean) =>
    viewOf({ ...startLessons(homeless), step: 'farewell' })!.say!.lines.join(' ');

  it('is not sent to a tent that is not there; one with a tent still is', () => {
    expect(farewell(false)).toContain('go up to your tent');
    const no = farewell(true);
    expect(no).not.toContain('go up to your tent');
    expect(no).toContain('pitch your tent');
    expect(no).toContain('You know where I am');
  });

  it('startLessons only carries the flag when it is set, so stored lessons stay as they were', () => {
    expect('homeless' in startLessons()).toBe(false);
    expect(startLessons(true).homeless).toBe(true);
    expect(LessonState.safeParse(startLessons()).success).toBe(true);
  });
});

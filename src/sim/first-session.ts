// The first session's lessons (docs/design/drafts/first-session-brief.md), pure: (state, event) → state. The server
// feeds it what it saw (moves) and what the client reports (things only the screen knows); lines and objectives are
// characters' (content/cast/onboarding/), never AI. Built so far: the frog's lessons, up to setting off for Hank.
import { z } from 'zod';
import FROG_JSON from '../../content/cast/onboarding/frog.json' with { type: 'json' };
import OBJECTIVES_JSON from '../../content/cast/onboarding/objectives.json' with { type: 'json' };
import type { LessonReport, LessonView } from '../../shared/lessons.ts';

export const LESSONS = {
  /** How far to walk and turn before the move lesson counts them. [DEFAULT] */
  forwardM: 1,
  turnRad: 0.6,
} as const;

export const STEPS = ['move', 'view', 'home', 'map', 'findHank', 'done'] as const;
export type Step = (typeof STEPS)[number];
const TICKS = ['forward', 'left', 'right'] as const;

export const LessonState = z.object({
  step: z.enum(STEPS),
  forward: z.number(),
  left: z.number(),
  right: z.number(),
  mapOpened: z.boolean(),
});
export type LessonState = z.infer<typeof LessonState>;

export const startLessons = (): LessonState => ({
  step: 'move',
  forward: 0,
  left: 0,
  right: 0,
  mapOpened: false,
});

export type LessonEvent =
  /** A move the server accepted: metres walked forward and the turn (positive: left). */
  | { kind: 'moved'; forwardM: number; turnRad: number }
  | { kind: 'report'; step: string; what: LessonReport; atHome: boolean }
  | { kind: 'skip' };

const ticked = (s: LessonState) => ({
  forward: s.forward >= LESSONS.forwardM,
  left: s.left >= LESSONS.turnRad,
  right: s.right >= LESSONS.turnRad,
});
const to = (s: LessonState, step: Step): LessonState => ({ ...s, step });

/** The next state, or the same object when nothing changed. */
export function advance(s: LessonState, e: LessonEvent): LessonState {
  if (s.step === 'done') return s;
  if (e.kind === 'skip') return to(s, 'done');
  if (e.kind === 'moved') {
    if (s.step !== 'move') return s;
    const n = {
      ...s,
      forward: s.forward + Math.max(0, e.forwardM),
      left: s.left + Math.max(0, e.turnRad),
      right: s.right + Math.max(0, -e.turnRad),
    };
    const t = ticked(n);
    return t.forward && t.left && t.right ? to(n, 'view') : n;
  }
  if (e.step !== s.step) return s; // a late report for an earlier step
  if (s.step === 'view' && e.what === 'view') return to(s, 'home');
  if (s.step === 'home' && e.what === 'tentInspected' && e.atHome) return to(s, 'map');
  if (s.step === 'map' && e.what === 'mapOpened' && !s.mapOpened) return { ...s, mapOpened: true };
  if (s.step === 'map' && e.what === 'mapClosed' && s.mapOpened) return to(s, 'findHank');
  return s;
}

const FROG = 'frog';
/** What the client draws for this state (null when the lessons are over). */
export function viewOf(s: LessonState): LessonView | null {
  if (s.step === 'done') return null;
  const o = OBJECTIVES_JSON[s.step];
  const f = FROG_JSON;
  const say = (sayId: string, ...lines: string[]) => ({ sayId, speaker: FROG, lines });
  const t = ticked(s);
  return {
    step: s.step,
    title: o.title,
    line: o.line,
    ticks: s.step === 'move' ? TICKS.map((id) => ({ id, done: t[id] })) : [],
    say: {
      move: say('move', f.move.say, f.move.shift),
      view: say('view', f.move.done, f.view.say),
      home: say('home', f.view.done, f.home.say),
      map: s.mapOpened ? say('map-found', f.map.found, f.map.close) : say('map', f.home.done, f.map.say),
      findHank: say('findHank', ...f.toHank),
    }[s.step],
    ...(s.step === 'home' && { marker: { place: 'home' } }),
    ...((s.step === 'map' || s.step === 'findHank') && { marker: { npc: 'hank' } }),
  };
}

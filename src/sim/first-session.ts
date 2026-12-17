// The first session's lessons (docs/design/drafts/first-session-brief.md), pure: (state, event) → state. The server
// feeds it what it saw (moves) and what the client reports (things only the screen knows); lines and objectives are
// characters' (content/cast/onboarding/), never AI. Built so far: the frog's lessons and Hank's, up to the walk to Bagel.
import { z } from 'zod';
import FROG_JSON from '../../content/cast/onboarding/frog.json' with { type: 'json' };
import HANK_JSON from '../../content/cast/onboarding/hank.json' with { type: 'json' };
import OBJECTIVES_JSON from '../../content/cast/onboarding/objectives.json' with { type: 'json' };
import type { LessonReport, LessonView } from '../../shared/lessons.ts';

export const LESSONS = {
  /** How far to walk and turn before the move lesson counts them. [DEFAULT] */
  forwardM: 1,
  turnRad: 0.6,
  /** Hank notices a new settler this near and comes over; he has met them this near. [DEFAULT] */
  noticeM: 10,
  meetM: 3,
  /** A creature this near counts as tracked down. [DEFAULT] */
  trackM: 8,
  /** While teaching, Hank closes up when they're further than this, at most this often. [DEFAULT] */
  followM: 5,
  followEveryMs: 5_000,
} as const;

export const STEPS = [
  'move',
  'view',
  'home',
  'map',
  'findHank',
  'track',
  'hunt',
  'cook',
  'eat',
  'findBagel',
  'done',
] as const;
/** The steps Hank stays with them for. */
export const WITH_HANK: ReadonlySet<Step> = new Set(['track', 'hunt', 'cook', 'eat']);
export type Step = (typeof STEPS)[number];
const TICKS = ['forward', 'left', 'right'] as const;

export const LessonState = z.object({
  step: z.enum(STEPS),
  forward: z.number(),
  left: z.number(),
  right: z.number(),
  mapOpened: z.boolean(),
  /** Hunts that got away, for Hank's next words. */
  misses: z.number().int().default(0),
  /** Hank has seen them and is on his way (the client turns and waves him on the 'hank-notice' line). */
  noticed: z.boolean().default(false),
});
export type LessonState = z.infer<typeof LessonState>;

export const startLessons = (): LessonState => ({
  step: 'move',
  forward: 0,
  left: 0,
  right: 0,
  mapOpened: false,
  misses: 0,
  noticed: false,
});

export type LessonEvent =
  /** A move the server accepted: metres walked forward and the turn (positive: left). */
  | { kind: 'moved'; forwardM: number; turnRad: number }
  | { kind: 'report'; step: string; what: LessonReport; atHome: boolean }
  /** The server's own results: Hank reached them, a creature is close, the hunt, the fire, the meal. */
  | { kind: 'noticed' | 'met' | 'nearPrey' | 'hunted' | 'missed' | 'cooked' | 'ate' }
  | { kind: 'skip' };

/** Which step each of the server's results finishes. */
const DONE_BY = {
  met: ['findHank', 'track'],
  nearPrey: ['track', 'hunt'],
  hunted: ['hunt', 'cook'],
  cooked: ['cook', 'eat'],
  ate: ['eat', 'findBagel'],
} as const;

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
  if (e.kind === 'noticed') return s.step === 'findHank' && !s.noticed ? { ...s, noticed: true } : s;
  if (e.kind === 'missed') return s.step === 'hunt' ? { ...s, misses: s.misses + 1 } : s;
  if (e.kind !== 'report') {
    const [from, next] = DONE_BY[e.kind];
    // Someone who finds prey or hunts before being told to has done that step all the same.
    if (s.step === from) return to(s, next);
    return e.kind === 'hunted' && s.step === 'track' ? to(s, 'cook') : s;
  }
  if (e.step !== s.step) return s; // a late report for an earlier step
  if (s.step === 'view' && e.what === 'view') return to(s, 'home');
  if (s.step === 'home' && e.what === 'tentInspected' && e.atHome) return to(s, 'map');
  if (s.step === 'map' && e.what === 'mapOpened' && !s.mapOpened) return { ...s, mapOpened: true };
  if (s.step === 'map' && e.what === 'mapClosed' && s.mapOpened) return to(s, 'findHank');
  return s;
}

/** What the client draws for this state (null when the lessons are over). */
export function viewOf(s: LessonState): LessonView | null {
  if (s.step === 'done') return null;
  const o = OBJECTIVES_JSON[s.step];
  const f = FROG_JSON;
  const h = HANK_JSON;
  const by =
    (speaker: string) =>
    (sayId: string, ...lines: string[]) => ({ sayId, speaker, lines });
  const frog = by('frog');
  const hank = by('hank');
  const t = ticked(s);
  const said = () => {
    switch (s.step) {
      case 'move':
        return frog('move', f.move.say, f.move.shift);
      case 'view':
        return frog('view', f.move.done, f.view.say);
      case 'home':
        return frog('home', f.view.done, f.home.say);
      case 'map':
        return s.mapOpened
          ? frog('map-found', f.map.found, f.map.close)
          : frog('map', f.home.done, f.map.say);
      case 'findHank':
        return s.noticed ? hank('hank-notice', ...h.notice) : frog('findHank', ...f.toHank);
      case 'track':
        return hank('track', h.greet, h.knife.say, h.knife.done, h.track.say);
      case 'hunt':
        return s.misses > 0
          ? hank(`miss-${s.misses}`, h.miss[(s.misses - 1) % h.miss.length] as string)
          : hank('hunt', h.track.done, h.hunt.say);
      case 'cook':
        return hank('cook', h.hunt.done, h.followMe[0] as string, h.hunger, h.cook.say, h.rawWarning);
      case 'eat':
        return hank('eat', h.cook.done, h.spoilage, h.eat.say);
      default:
        return hank('findBagel', h.eat.done, h.toBagel);
    }
  };
  return {
    step: s.step,
    title: o.title,
    line: o.line,
    ticks: s.step === 'move' ? TICKS.map((id) => ({ id, done: t[id] })) : [],
    say: said(),
    ...(s.step === 'home' && { marker: { place: 'home' } }),
    ...((s.step === 'map' || s.step === 'findHank' || WITH_HANK.has(s.step)) && { marker: { npc: 'hank' } }),
    ...(s.step === 'findBagel' && { marker: { npc: 'bagel' } }),
  };
}

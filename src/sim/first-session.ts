// The first session's tutorial (docs/design/drafts/first-session-v1.md), pure: (state, event) → state. The server
// feeds it what it saw (moves, picks, the offer) and what the client reports (things only the screen knows). Lines and
// objectives are prewritten (content/cast/onboarding/), never AI.
import { z } from 'zod';
import FROG_JSON from '../../content/cast/onboarding/frog.json' with { type: 'json' };
import OBJECTIVES_JSON from '../../content/cast/onboarding/objectives.json' with { type: 'json' };
import SIMONE_JSON from '../../content/cast/onboarding/simone.json' with { type: 'json' };
import V1_JSON from '../../content/cast/onboarding/v1.json' with { type: 'json' };
import type { LessonReport, LessonView } from '../../shared/lessons.ts';

export const LESSONS = {
  /** How far to walk and turn before the move lesson counts them. [DEFAULT] */
  forwardM: 1,
  turnRad: 0.6,
  /** Simone notices a new settler this near and comes over; they have met this near. [DEFAULT] */
  noticeM: 10,
  meetM: 3,
  /** While she shows them picking, she closes up when they're further than this, at most this often. [DEFAULT] */
  followM: 5,
  followEveryMs: 5_000,
  /** The tutorial mushrooms: private to the learner, so they're always there to find. [DEFAULT] */
  demoSpecies: 'glowcap',
  pairSpecies: 'lacepipe',
  pairAtM: [6, 9],
  pickM: 3,
} as const;

export const STEPS = [
  'move',
  'view',
  'map',
  'findSimone',
  'pick',
  'bag',
  'pair',
  'offer',
  'farewell',
  'done',
] as const;
export type Step = (typeof STEPS)[number];
/** Steps Simone stands with them (following in `pick` and `bag`, waiting while they search). */
export const WITH_SIMONE: ReadonlySet<Step> = new Set(['pick', 'bag', 'pair', 'offer']);
const TICKS = ['forward', 'left', 'right'] as const;

const Spot = z.object({ id: z.string(), species: z.string(), x: z.number(), z: z.number() });
export type LessonSpot = z.infer<typeof Spot>;

export const LessonState = z.object({
  step: z.enum(STEPS),
  forward: z.number(),
  left: z.number(),
  right: z.number(),
  mapOpened: z.boolean(),
  bagOpened: z.boolean(),
  /** Simone has seen them and is on her way. */
  noticed: z.boolean(),
  /** How many of the pair they carry (0–2). */
  pair: z.number().int(),
  /** Their tutorial mushrooms still in the ground. */
  spots: z.array(Spot),
});
export type LessonState = z.infer<typeof LessonState>;

export const startLessons = (): LessonState => ({
  step: 'move',
  forward: 0,
  left: 0,
  right: 0,
  mapOpened: false,
  bagOpened: false,
  noticed: false,
  pair: 0,
  spots: [],
});

export type LessonEvent =
  /** A move the server accepted: metres walked forward and the turn (positive: left). */
  | { kind: 'moved'; forwardM: number; turnRad: number }
  | { kind: 'report'; step: string; what: LessonReport }
  | { kind: 'noticed' | 'met' | 'offered' | 'skip' }
  /** Mushrooms put in the ground for them. */
  | { kind: 'grew'; spots: LessonSpot[] }
  /** They picked one of their spots, or any mushroom: what of the pair they carry now. */
  | { kind: 'picked'; spotId?: string; pair: number };

const ticked = (s: LessonState) => ({
  forward: s.forward >= LESSONS.forwardM,
  left: s.left >= LESSONS.turnRad,
  right: s.right >= LESSONS.turnRad,
});
const to = (s: LessonState, step: Step): LessonState => ({ ...s, step });

/** The next state, or the same object when nothing changed. */
export function advance(s: LessonState, e: LessonEvent): LessonState {
  if (s.step === 'done') return s;
  switch (e.kind) {
    case 'skip':
      return { ...s, step: 'done', spots: [] };
    case 'moved': {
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
    case 'noticed':
      return s.step === 'findSimone' && !s.noticed ? { ...s, noticed: true } : s;
    case 'met':
      return s.step === 'findSimone' ? to(s, 'pick') : s;
    case 'grew':
      return { ...s, spots: [...s.spots, ...e.spots] };
    case 'picked': {
      const spots = e.spotId ? s.spots.filter((x) => x.id !== e.spotId) : s.spots;
      if (s.step === 'pick' && spots.length < s.spots.length) return { ...s, step: 'bag', spots };
      const pair = Math.min(2, e.pair);
      if (s.step === 'pair') return { ...s, step: pair >= 2 ? 'offer' : 'pair', pair, spots };
      // Lost the lot before offering one: look for the pair again.
      if (s.step === 'offer' && pair < 1) return { ...s, step: 'pair', pair, spots };
      return spots.length < s.spots.length ? { ...s, spots } : s;
    }
    case 'offered':
      return s.step === 'offer' || s.step === 'pair' ? { ...s, step: 'farewell', spots: [] } : s;
    case 'report':
      if (e.step !== s.step) return s; // a late report for an earlier step
      if (s.step === 'view' && e.what === 'view') return to(s, 'map');
      if (s.step === 'map' && e.what === 'mapOpened' && !s.mapOpened) return { ...s, mapOpened: true };
      if (s.step === 'map' && e.what === 'mapClosed' && s.mapOpened) return to(s, 'findSimone');
      if (s.step === 'bag' && e.what === 'bagOpened' && !s.bagOpened) return { ...s, bagOpened: true };
      if (s.step === 'bag' && e.what === 'bagClosed' && s.bagOpened) return to(s, 'pair');
      if (s.step === 'farewell' && e.what === 'dialogueClosed') return to(s, 'done');
      return s;
  }
}

/** What the client draws for this state (null when the tutorial is over). */
export function viewOf(s: LessonState): LessonView | null {
  if (s.step === 'done') return null;
  const O = OBJECTIVES_JSON;
  const f = FROG_JSON;
  const m = SIMONE_JSON;
  const v = V1_JSON;
  const objective = {
    move: O.move,
    view: O.view,
    map: v.objectives.map,
    findSimone: O.findSimone,
    pick: O.pick,
    bag: O.bag,
    pair: O.pair,
    offer: O.offer,
    farewell: v.objectives.farewell,
  }[s.step];
  const by =
    (speaker: string) =>
    (sayId: string, ...lines: string[]) => ({ sayId, speaker, lines });
  const frog = by('frog');
  const simone = by('simone');
  const t = ticked(s);
  const said = () => {
    switch (s.step) {
      case 'move':
        return frog('move', f.move.say, f.move.shift);
      case 'view':
        return frog('view', f.move.done, f.view.say);
      case 'map':
        return s.mapOpened
          ? frog('map-found', f.map.found, f.map.close)
          : frog('map', f.view.done, ...v.frog.map);
      case 'findSimone':
        return s.noticed
          ? simone('simone-notice', ...v.simone.notice)
          : frog('findSimone', ...v.frog.toSimone);
      case 'pick':
        return simone('pick', m.demo, m.pick);
      case 'bag':
        return simone('bag', m.picked, m.bag.say);
      case 'pair':
        return s.pair === 1 ? simone('pair-1', m.oneOfTwo) : simone('pair', m.bag.done, m.pairAsk);
      case 'offer':
        return simone('offer', m.twoOfTwo, m.offerHow);
      default:
        return frog('farewell', ...v.frog.farewell);
    }
  };
  return {
    step: s.step,
    title: objective.title,
    line: objective.line,
    ticks: s.step === 'move' ? TICKS.map((id) => ({ id, done: t[id] })) : [],
    ...(s.step === 'pair' && { count: { n: s.pair, of: 2 } }),
    say: said(),
    ...((s.step === 'map' || s.step === 'findSimone' || s.step === 'offer') && {
      marker: { npc: 'simone' },
    }),
  };
}

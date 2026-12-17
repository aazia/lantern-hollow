// First steps in the hollow (survival.md §16.7 step 1): one quiet hint at a time above the controls line, each gone
// once you've done it, shown once per settler. The wording is characters' (docs/design/drafts/arrival-hints.md).
// Instructions only, pre-written; never in ?shot (frozen screenshots) unless ?arrival. Text only (§15).
import { P } from '../player/player.ts';
import { myCamp } from '../player/camps.ts';
import { G } from '../state.ts';
import { hasKit } from './pitch.ts';

const SEEN = 'lh_arrival_done';
type Step = { id: string; text: string; done: () => boolean };

let turned = 0,
  walked = 0,
  pressedA = false,
  lastYaw: number | null = null,
  lastAt: { x: number; z: number } | null = null,
  done = false,
  el: HTMLElement | null = null;

const STEPS: Step[] = [
  { id: 'look', text: '← → to look around', done: () => turned >= Math.PI / 2 },
  { id: 'walk', text: '↑ to walk, Shift to run', done: () => walked >= 5 },
  { id: 'act', text: 'A shows what you can do here', done: () => pressedA },
  {
    id: 'tent',
    text: 'Find a spot for your tent, away from the water, then A → Pitch your tent here',
    done: () => !hasKit() || !!myCamp()?.claim || !!myCamp()?.tent,
  },
];

function seen(): boolean {
  try {
    return localStorage.getItem(SEEN) === '1';
  } catch {
    return false;
  }
}

/** Called when A opens the actions list. */
export function arrivalPressedA(): void {
  pressedA = true;
}

export function initArrival(): void {
  const q = new URLSearchParams(location.search);
  done = seen() || (q.has('shot') && !q.has('arrival'));
  el = document.createElement('div');
  el.id = 'arrivalHint';
  el.setAttribute('role', 'status');
  el.hidden = true;
  document.body.append(el);
}

/** Each frame while the game runs. */
export function updArrival(): void {
  if (done || !el || !G.started || G.mode !== 'land') {
    if (el) el.hidden = true;
    return;
  }
  if (lastYaw !== null) turned += Math.abs(G.yaw - lastYaw);
  lastYaw = G.yaw;
  if (lastAt) walked += Math.hypot(P.x - lastAt.x, P.z - lastAt.z);
  lastAt = { x: P.x, z: P.z };
  const step = STEPS.find((s) => !s.done());
  if (!step) {
    done = true;
    el.hidden = true;
    try {
      localStorage.setItem(SEEN, '1');
    } catch {
      /* private mode: shown again next time, harmless */
    }
    return;
  }
  if (el.dataset.step !== step.id) {
    el.dataset.step = step.id;
    el.textContent = step.text;
  }
  el.hidden = G.ui !== 'none';
}

export const arrivalState = () => ({
  done,
  step: el?.hidden ? null : (el?.dataset.step ?? null),
  text: el?.hidden ? null : (el?.textContent ?? null),
});

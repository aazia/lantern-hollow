// The HUD hint line and the action button.
// (Split from the single-file client in P2; behaviour unchanged.)
import { dive, surface } from '../player/dive.ts';
import { inWater } from '../player/player.ts';
import { act, hud, touch } from './dom.ts';
import { G } from '../state.ts';

let actShown: string | null;
export function setHud() {
  hud.textContent = !G.started
    ? ''
    : G.mode === 'uw'
      ? touch
        ? 'Left thumb swims where you look · tap Surface to climb out'
        : 'WASD swim where you look · Space up · C down · Shift fast · E or swim up to surface'
      : touch
        ? 'Left thumb walks · right thumb looks'
        : G.locked
          ? 'WASD walk · Shift run · Space jump · C crouch · ↓ in the river dives · M sound · Esc frees the mouse'
          : 'Click the forest to look around with the mouse · WASD to walk';
}
export function setAct() {
  const want = touch && G.started && !G.fading ? (G.mode === 'uw' ? 'Surface' : inWater() ? 'Dive' : '') : '';
  if (want !== actShown) {
    actShown = want;
    act.hidden = !want;
    act.textContent = want;
  }
}
export function initHud1(): void {
  actShown = null;
  act.onclick = () => {
    if (G.mode === 'uw') surface();
    else if (inWater()) dive();
  };
}

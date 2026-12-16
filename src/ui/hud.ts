// The HUD hint line and the action button.
// The key hints follow CLAUDE.md §3. Touch has no controls (desktop only); phones see a note instead.
import { dive, surface } from '../player/dive.ts';
import { inWater } from '../player/player.ts';
import { act, hud, touch } from './dom.ts';
import { G } from '../state.ts';

let actShown: string | null;
export function setHud() {
  hud.textContent = !G.started
    ? ''
    : touch
      ? 'Lantern Hollow is played on a computer, with a keyboard'
      : G.mode === 'uw'
        ? '↑ swim · ← → turn · double-tap and hold ↑ to rise · ↓ sink · Shift fast · swim to the top to surface'
        : '← → turn · ↑ walk · Shift run · double-tap ↑ jump · ↓ crouch (dive in the river) · Space talk · Enter chat · M sound';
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

// The HUD hint line. (Location actions are the A menu, src/ui/actions.ts.)
// The key hints follow CLAUDE.md §3. Touch has no controls (desktop only); phones see a note instead.
import { hud, touch } from './dom.ts';
import { G } from '../state.ts';

export function setHud() {
  hud.textContent = !G.started
    ? ''
    : touch
      ? 'Lantern Hollow is played on a computer, with a keyboard'
      : G.mode === 'uw'
        ? '↑ swim · ← → turn · double-tap and hold ↑ to rise · ↓ sink · Shift fast · A actions · swim to the top to surface'
        : '← → turn · ↑ walk · Shift run · double-tap ↑ jump · ↓ crouch (dive in the river) · A actions · I bag · Space talk · Enter chat · F fullscreen · M map · N sound';
}

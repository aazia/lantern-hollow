// The intro card and starting the game.
// (Split from the single-file client in P2; behaviour unchanged.)
import { toggleSound } from '../audio/audio.ts';
import { tryLock } from '../player/input.ts';
import { go, intro, qual, snd } from './dom.ts';
import { setHud } from './hud.ts';
import { G } from '../state.ts';

// start
function start() {
  if (G.started) return;
  G.started = true;
  intro.classList.add('off');
  snd.hidden = false;
  qual.hidden = false;
  setHud();
  tryLock();
  toggleSound();
}
export function initIntro1(): void {
  go.onclick = start;
  go.disabled = false;
  go.textContent = 'Step into the hollow';
}

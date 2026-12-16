// The intro card and starting the game.
import { toggleSound } from '../audio/audio.ts';
import { go, intro, qual, snd } from './dom.ts';
import { setHud } from './hud.ts';
import { restoreFullscreen } from './fullscreen.ts';
import { showBar } from './inventory.ts';
import { G } from '../state.ts';

// start
function start() {
  if (G.started) return;
  G.started = true;
  intro.classList.add('off');
  snd.hidden = false;
  qual.hidden = false;
  showBar();
  restoreFullscreen(); // the start click is the user gesture browsers require
  setHud();
  toggleSound();
}
export function initIntro1(): void {
  go.onclick = start;
  go.disabled = false;
  go.textContent = 'Step into the hollow';
}

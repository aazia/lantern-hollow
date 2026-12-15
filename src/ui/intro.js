// The intro card and starting the game.
// (Split from the single-file client in P2; behaviour unchanged.)
import { toggleSound } from '../audio/audio.js';
import { tryLock } from '../player/input.js';
import { go, intro, qual, snd } from './dom.js';
import { setHud } from './hud.js';
import { G } from '../state.js';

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
export function initIntro1() {
  go.onclick = start;
  go.disabled = false;
  go.textContent = 'Step into the hollow';
}

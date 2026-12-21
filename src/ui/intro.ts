// The intro card and starting the game.
import { toggleSound } from '../audio/audio.ts';
import { go, intro, qual, snd } from './dom.ts';
import { setHud } from './hud.ts';
import { showPrivacy } from './notices.ts';
import { showBar } from './inventory.ts';
import { G } from '../state.ts';

/** Into the hollow (the intro card's button, or settler creation's "Enter the hollow", which is the same step). */
export function start(): void {
  if (G.started) return;
  G.started = true;
  intro.classList.add('off');
  snd.hidden = false;
  qual.hidden = false;
  showBar();
  setHud();
  toggleSound();
}
export function initIntro1(): void {
  go.onclick = start;
  go.disabled = false;
  go.textContent = 'Come in';
  const privacy = document.getElementById('titlePrivacy');
  if (privacy) privacy.onclick = showPrivacy;
}

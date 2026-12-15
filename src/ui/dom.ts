// The page elements the game uses.
// (Split from the single-file client in P2; behaviour unchanged.)

let go: HTMLElement | null, intro: HTMLElement | null, hud: HTMLElement | null, tagEl: HTMLElement | null, snd: HTMLElement | null, qual: HTMLElement | null, joy: HTMLElement | null, knob: Element | null, act: HTMLElement | null, fade: HTMLElement | null, fadeT: HTMLElement | null, touch: boolean;
export function initDom1() {
  // colours in this file are converted by hand (C() = sRGB hex to linear); keep the engine from converting twice
  go = document.getElementById('go');
  intro = document.getElementById('intro');
  hud = document.getElementById('hud');
  tagEl = document.getElementById('tag');
  snd = document.getElementById('snd');
  qual = document.getElementById('qual');
  joy = document.getElementById('joy');
  knob = joy.firstElementChild;
  act = document.getElementById('act');
  fade = document.getElementById('fade');
  fadeT = document.getElementById('fadeT');
  touch = matchMedia('(pointer:coarse)').matches;
  if (touch)
    document.getElementById('keys').textContent =
      'Left thumb to walk · right thumb to look · tap Dive in the river';
}
export { go, intro, hud, tagEl, snd, qual, joy, knob, act, fade, fadeT, touch };

// The page elements the game uses.
// (Split from the single-file client in P2; behaviour unchanged.)

let go: HTMLButtonElement,
  intro: HTMLElement,
  hud: HTMLElement,
  tagEl: HTMLElement,
  snd: HTMLElement,
  qual: HTMLElement,
  joy: HTMLElement,
  knob: HTMLElement,
  act: HTMLElement,
  fade: HTMLElement,
  fadeT: HTMLElement,
  touch: boolean;
/** A page element the game needs (index.html has every one), as the type it is. */
function byId<E extends HTMLElement = HTMLElement>(id: string, type?: { new (): E }): E {
  const e = document.getElementById(id);
  if (!e || (type && !(e instanceof type))) throw new Error(`index.html is missing #${id}`);
  return e as E;
}
export function initDom1(): void {
  // colours in this file are converted by hand (C() = sRGB hex to linear); keep the engine from converting twice
  go = byId('go', HTMLButtonElement);
  intro = byId('intro');
  hud = byId('hud');
  tagEl = byId('tag');
  snd = byId('snd');
  qual = byId('qual');
  joy = byId('joy');
  const k = joy.firstElementChild;
  if (!(k instanceof HTMLElement)) throw new Error('index.html is missing the joystick knob');
  knob = k;
  act = byId('act');
  fade = byId('fade');
  fadeT = byId('fadeT');
  touch = matchMedia('(pointer:coarse)').matches;
  if (touch) byId('keys').textContent = 'Left thumb to walk · right thumb to look · tap Dive in the river';
}
export { go, intro, hud, tagEl, snd, qual, joy, knob, act, fade, fadeT, touch };

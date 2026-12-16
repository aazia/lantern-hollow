// The page elements the game uses.

let go: HTMLButtonElement,
  intro: HTMLElement,
  hud: HTMLElement,
  tagEl: HTMLElement,
  snd: HTMLElement,
  qual: HTMLElement,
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
  act = byId('act');
  fade = byId('fade');
  fadeT = byId('fadeT');
  touch = matchMedia('(pointer:coarse)').matches;
  // no touch controls (tech.md §8): phones can look, but the game is played with a keyboard
  if (touch) byId('keys').textContent = 'Best on a computer, with a keyboard.';
}
export { go, intro, hud, tagEl, snd, qual, act, fade, fadeT, touch };

// Settings (the gear in the corner): cursor size (normal / big / huge, CLAUDE.md §3) and the cursor sparkles. Both
// are remembered on this device. The size picks which of the hand-painted cursor images the CSS uses (cursors.ts,
// --cur-* in style.css) and scales the sparkles.
import { openFrogNotes } from './frog.ts';
import { applyCursorSet, watchCursorEdges } from './cursors.ts';
import { setCursorFx, setCursorFxScale } from './cursorFx.ts';
import { makePanel } from './panel.ts';
import { showPrivacy } from './notices.ts';
import { openBug } from './bug.ts';
import { currentView, onView, setView, type View } from '../player/view.ts';
import { chooseMic, micChoices, NOTICE, voiceAvailable, voicePttKey } from './voice.ts';

export const CURSOR_SIZES = { normal: 1, big: 1.5, huge: 2 } as const;
export type CursorSize = keyof typeof CURSOR_SIZES;

const read = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string): void => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
const isSize = (s: string | null): s is CursorSize => s !== null && s in CURSOR_SIZES;

export function setCursorSize(s: CursorSize): void {
  document.documentElement.dataset.cursorSize = s;
  applyCursorSet(s);
  setCursorFxScale(CURSOR_SIZES[s]);
  write('lh_cursor_size', s);
}

/** Voice: the microphone to use, and the one-line promise. Only where voice is on. */
function voiceSet(): HTMLElement {
  const set = document.createElement('fieldset');
  set.id = 'voiceSet';
  const legend = document.createElement('legend');
  legend.textContent = 'Voice';
  const label = document.createElement('label');
  label.textContent = 'Microphone ';
  const pick = document.createElement('select');
  pick.name = 'voice-mic';
  const def = new Option('Default microphone', '');
  pick.append(def);
  pick.addEventListener('change', () => void chooseMic(pick.value || null));
  label.append(pick);
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = `Hold ${voicePttKey.replace('Key', '')} to talk to people near you. ${NOTICE}`;
  set.append(legend, label, hint);
  // the names show once the browser has let the page use a microphone
  void micChoices().then(({ current, list }) => {
    for (const d of list) pick.append(new Option(d.label, d.id));
    pick.value = list.some((d) => d.id === current) ? (current ?? '') : '';
  });
  return set;
}

let offView: (() => void) | null = null;

function render(el: HTMLElement): void {
  const title = document.createElement('h2');
  title.textContent = 'Settings';
  const size = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = 'Cursor size';
  size.append(legend);
  const now = document.documentElement.dataset.cursorSize;
  for (const s of Object.keys(CURSOR_SIZES) as CursorSize[]) {
    const label = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'cursor-size';
    r.value = s;
    r.checked = s === now;
    r.addEventListener('change', () => setCursorSize(s));
    label.append(r, ' ' + s[0]?.toUpperCase() + s.slice(1));
    size.append(label);
  }
  // the view (V): high behind, over the shoulder or first person (decisions/2026-12-17-visuals-third-person.md)
  const viewSet = document.createElement('fieldset');
  const viewLegend = document.createElement('legend');
  viewLegend.textContent = 'View (V)';
  viewSet.append(viewLegend);
  const radios = new Map<View, HTMLInputElement>();
  for (const [v, name] of [
    ['first', 'First person'],
    ['third', 'Over the shoulder'],
    ['high', 'High behind'],
  ] as const) {
    const label = document.createElement('label');
    const r = document.createElement('input');
    r.type = 'radio';
    r.name = 'view';
    r.value = v;
    r.checked = currentView() === v;
    r.addEventListener('change', () => setView(v));
    radios.set(v, r);
    label.append(r, ' ' + name);
    viewSet.append(label);
  }
  offView?.(); // the panel is drawn afresh each time it opens: keep one listener
  offView = onView((v) => {
    const r = radios.get(v);
    if (r) r.checked = true;
  });
  const fx = document.createElement('label');
  fx.className = 'toggle';
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.name = 'cursor-fx';
  c.checked = read('lh_cursor_fx') !== '0';
  c.addEventListener('change', () => {
    write('lh_cursor_fx', c.checked ? '1' : '0');
    setCursorFx(c.checked);
  });
  fx.append(c, ' Cursor sparkles (always off when your computer asks for reduced motion)');
  const priv = document.createElement('button');
  priv.type = 'button';
  priv.id = 'privacyOpen';
  priv.textContent = 'Privacy and data';
  priv.addEventListener('click', () => {
    el.hidden = true;
    showPrivacy();
  });
  const help = document.createElement('button');
  help.type = 'button';
  help.id = 'helpOpen';
  help.textContent = "Help (the frog's notes)";
  help.addEventListener('click', openFrogNotes);
  const bug = document.createElement('button');
  bug.type = 'button';
  bug.id = 'bugOpen';
  bug.textContent = 'Report a bug';
  bug.addEventListener('click', openBug);
  const parts: HTMLElement[] = [title, size, fx, viewSet];
  if (voiceAvailable()) parts.push(voiceSet());
  el.replaceChildren(...parts, help, priv, bug);
}

let toggle: () => void = () => {};
let close: (t?: Node | null) => void = () => {};
export const toggleSettings = (): void => toggle();
export const closeSettings = (t: Node | null = null): void => close(t);

export function initSettings(): void {
  const btn = document.createElement('button');
  btn.id = 'setBtn';
  btn.type = 'button';
  btn.textContent = '⚙';
  btn.title = 'Settings';
  btn.setAttribute('aria-label', 'Settings');
  document.body.append(btn);
  const p = makePanel('settings', 'settings', 'Settings', render, btn);
  toggle = p.toggle;
  close = p.close;
  const s = read('lh_cursor_size');
  setCursorSize(isSize(s) ? s : 'normal');
  watchCursorEdges();
  setCursorFx(read('lh_cursor_fx') !== '0');
}

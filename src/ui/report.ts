// Reporting a player (specs/trials.md §1–2, v1): right-click a settler → "Report to the wishing well" → why (required,
// at most 500 characters) → send. Only Azia reads it. Nothing in the world shows a report was made and the reported
// player is never told, so the only reply is a quiet note to you. The server checks who may report whom and how often.
// A right-click that drags is looking around (src/player/look.ts), never this. Text only (§15).
import { camera, renderer } from '../render/renderer.ts';
import { settlerAt } from '../player/others.ts';
import { G } from '../state.ts';
import { openChat } from './chat.ts';
import { note } from './notes.ts';
import { voiceBlock, voiceMenuFor, voiceMute } from './voice.ts';

export const MAX_REPORT_CHARS = 500;
let send: ((playerId: string, reason: string) => string) | null = null;
/** Set by src/player/online.ts once connected; solo there is nobody to report. */
export function setReportSender(f: ((playerId: string, reason: string) => string) | null): void {
  send = f;
}

let menu: HTMLElement,
  menuName: HTMLElement,
  muteBtn: HTMLButtonElement,
  blockBtn: HTMLButtonElement,
  box: HTMLElement,
  title: HTMLElement,
  text: HTMLTextAreaElement,
  sendBtn: HTMLButtonElement;
let about: { id: string; name: string } | null = null;
let pending: string | null = null;

function place(el: HTMLElement, x: number, y: number): void {
  el.style.left = `${Math.min(x, innerWidth - el.offsetWidth - 8)}px`;
  el.style.top = `${Math.min(y, innerHeight - el.offsetHeight - 8)}px`;
}

function openMenu(who: { id: string; name: string }, x: number, y: number): void {
  about = who;
  menuName.textContent = who.name;
  // voice: only where it is on
  const v = voiceMenuFor(who.id);
  muteBtn.hidden = blockBtn.hidden = !v;
  if (v) {
    muteBtn.textContent = v.muted ? 'Unmute their voice' : 'Mute their voice';
    blockBtn.textContent = v.blocked ? 'Unblock their voice' : 'Block their voice';
  }
  menu.hidden = false;
  place(menu, x, y);
  G.ui = 'report';
}

function openBox(): void {
  if (!about) return;
  menu.hidden = true;
  title.textContent = `Report ${about.name} to the wishing well`;
  text.value = '';
  sendBtn.disabled = true;
  box.hidden = false;
  text.focus();
}

export function closeReport(clicked: Node | null = null): void {
  if (G.ui !== 'report') return;
  if (clicked && (menu.contains(clicked) || box.contains(clicked))) return;
  menu.hidden = true;
  box.hidden = true;
  text.blur();
  about = null;
  G.ui = 'none';
}

function submit(): void {
  const reason = text.value.trim();
  if (!about || !send || !reason) return;
  pending = send(about.id, reason.slice(0, MAX_REPORT_CHARS));
  closeReport();
}

/** The server took it. */
export function reportDone(replyTo: string | undefined): void {
  if (replyTo && pending && replyTo !== pending) return;
  pending = null;
  note('Your note is in the well. Only Azia reads it.');
}
/** The server said no, and why. */
export function reportRefused(reason: string | undefined): void {
  pending = null;
  note(reason ? `The well won't take it: ${reason}.` : "The well won't take it.");
}

export function initReport(): void {
  menu = document.createElement('div');
  menu.id = 'reportMenu';
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  menuName = document.createElement('b');
  const item = document.createElement('button');
  item.type = 'button';
  item.setAttribute('role', 'menuitem');
  item.textContent = 'Report to the wishing well';
  item.addEventListener('click', openBox);
  // a private word to them, at any distance (multiplayer.md §12)
  const whisper = document.createElement('button');
  whisper.type = 'button';
  whisper.setAttribute('role', 'menuitem');
  whisper.textContent = 'Whisper';
  whisper.addEventListener('click', () => {
    if (!about) return;
    const name = about.name;
    menu.hidden = true;
    G.ui = 'none';
    openChat(`/w ${name} `);
  });
  // their voice: muting is for you, for now; blocking is both ways, and kept (the server's list)
  const menuItem = (id: string, on: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.hidden = true;
    b.setAttribute('role', 'menuitem');
    b.addEventListener('click', () => {
      if (!about) return;
      on();
      closeReport();
    });
    return b;
  };
  muteBtn = menuItem('voiceMute', () => about && voiceMute(about.id, voiceMenuFor(about.id)?.muted !== true));
  blockBtn = menuItem(
    'voiceBlock',
    () => about && voiceBlock(about.id, voiceMenuFor(about.id)?.blocked !== true),
  );
  menu.append(menuName, whisper, muteBtn, blockBtn, item);

  box = document.createElement('section');
  box.id = 'report';
  box.hidden = true;
  box.setAttribute('role', 'dialog');
  title = document.createElement('h2');
  const p = document.createElement('p');
  p.textContent = 'Say what happened. Only Azia reads this; the other player is never told.';
  text = document.createElement('textarea');
  text.maxLength = MAX_REPORT_CHARS;
  text.rows = 5;
  text.setAttribute('aria-label', 'Why');
  text.addEventListener('input', () => (sendBtn.disabled = !text.value.trim()));
  text.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') closeReport();
  });
  const row = document.createElement('div');
  row.className = 'acts';
  sendBtn = document.createElement('button');
  sendBtn.type = 'button';
  sendBtn.textContent = 'Drop it in the well';
  sendBtn.addEventListener('click', submit);
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Never mind';
  cancel.addEventListener('click', () => closeReport());
  row.append(sendBtn, cancel);
  box.append(title, p, text, row);
  document.body.append(menu, box);

  // a right-click that stays put (a drag is looking around) on a settler
  const el = renderer.domElement;
  let down: { x: number; y: number } | null = null;
  el.addEventListener('pointerdown', (e) => {
    down = e.button === 2 ? { x: e.clientX, y: e.clientY } : null;
  });
  el.addEventListener('pointerup', (e) => {
    if (!down || e.button !== 2 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    down = null;
    if (!send || !G.started || G.mode !== 'land' || G.ui !== 'none') return;
    const who = settlerAt(e.clientX, e.clientY, camera, el.getBoundingClientRect());
    // after this click's own close-outside handling (src/player/input.ts)
    if (who) setTimeout(() => openMenu(who, e.clientX, e.clientY), 0);
  });
}

/** For tests. */
export const reportState = () => ({
  menu: menu.hidden ? null : menuName.textContent,
  box: box.hidden ? null : title.textContent,
  ui: G.ui,
});

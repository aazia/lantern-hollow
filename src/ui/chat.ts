// Enter = player chat (CLAUDE.md §3): Enter opens it, Enter again sends, an empty Enter or a click outside closes it
// (Esc too, outside fullscreen). Online, a line goes to the server and comes back to everyone (you included) through
// chatLine(); solo, it only shows here.
// Player text only ever reaches the page as text, never as HTML (§19.9).
import { G } from '../state.ts';

const MAX = 300;
let box: HTMLElement | null = null;
let input: HTMLInputElement | null = null;
let log: HTMLElement | null = null;
/** Set by src/player/online.ts while connected: sends a line, or returns false if it couldn't (reconnecting). */
let sender: ((text: string) => boolean) | null = null;

export function setChatSender(f: ((text: string) => boolean) | null): void {
  sender = f;
}

/** A line for the log (always kept to the last 30). */
export function chatLine(text: string, cls = ''): void {
  const c = el();
  const line = document.createElement('p');
  line.textContent = text;
  if (cls) line.className = cls;
  c.log.append(line);
  while (c.log.childElementCount > 30) c.log.firstElementChild?.remove();
}

function el(): { box: HTMLElement; input: HTMLInputElement; log: HTMLElement } {
  if (box && input && log) return { box, input, log };
  box = document.createElement('div');
  box.id = 'chat';
  box.hidden = true;
  // the log stays on screen when the box closes
  log = document.createElement('div');
  log.id = 'chat-log';
  log.setAttribute('aria-live', 'polite');
  input = document.createElement('input');
  input.type = 'text';
  input.maxLength = MAX;
  input.placeholder = 'Say something to the other settlers…';
  input.setAttribute('aria-label', 'Chat');
  input.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      send();
    } else if (e.code === 'Escape') closeChat();
  });
  box.append(input);
  document.body.append(log, box);
  return { box, input, log };
}

export function openChat(): void {
  if (G.ui !== 'none') return;
  const c = el();
  c.box.hidden = false;
  c.input.focus();
  G.ui = 'chat';
}

function send(): void {
  const c = el();
  const text = c.input.value.trim().slice(0, MAX);
  c.input.value = '';
  if (text) {
    if (!sender) chatLine('You: ' + text);
    else if (!sender(text)) chatLine("Not connected right now, so that wasn't sent.", 'note');
  }
  closeChat();
}

/** Close the chat; with a click target, only if the click was outside it. */
export function closeChat(clicked: Node | null = null): void {
  if (G.ui !== 'chat' || (clicked && box?.contains(clicked))) return;
  if (box) box.hidden = true;
  input?.blur();
  G.ui = 'none';
}

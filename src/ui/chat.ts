// Enter = player chat (CLAUDE.md §3): Enter opens it, Enter again sends, an empty Enter or a click outside closes it
// (Esc too, outside fullscreen). Online, a line goes to the server and comes back to everyone (you included) through
// chatLine(); solo, it only shows here.
// Player text only ever reaches the page as text, never as HTML (§19.9).
import { settlersState } from '../player/others.ts';
import { G } from '../state.ts';
import { isWhisper, parseWhisper, whisperNames, type Person } from './whisper.ts';

const MAX = 300;
let box: HTMLElement | null = null;
let input: HTMLInputElement | null = null;
let log: HTMLElement | null = null;
let names: HTMLElement | null = null;
/** Set by src/player/online.ts while connected: sends a line (to one player, for a whisper), or returns false if it
 *  couldn't (reconnecting). */
let sender: ((text: string, to?: string) => boolean) | null = null;

export function setChatSender(f: ((text: string, to?: string) => boolean) | null): void {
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
  names = document.createElement('div');
  names.id = 'chat-names';
  names.hidden = true;
  input.addEventListener('input', showNames);
  input.addEventListener('keydown', (e) => {
    if (e.code === 'Tab' && isWhisper(input?.value ?? '')) {
      e.preventDefault();
      const first = whisperNames(input?.value ?? '', online())[0];
      if (first) complete(first.name);
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      send();
    } else if (e.code === 'Escape') closeChat();
  });
  box.append(names, input);
  document.body.append(log, box);
  return { box, input, log };
}

/** The other settlers here now (whispers go to them). */
const online = (): Person[] => (sender ? settlersState().map(({ id, name }) => ({ id, name })) : []);

/** While a `/w ` line has no full name yet: the names it could be (Tab takes the first; a click takes one). */
function showNames(): void {
  if (!names || !input) return;
  const list = whisperNames(input.value, online());
  names.hidden = list.length === 0;
  names.replaceChildren(
    ...list.map((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name;
      b.addEventListener('mousedown', (e) => e.preventDefault()); // keep the input focused
      b.addEventListener('click', () => complete(p.name));
      return b;
    }),
  );
}
function complete(name: string): void {
  if (!input) return;
  input.value = `/w ${name} `;
  input.focus();
  showNames();
}

/** Open the chat (with a start already typed, e.g. "/w Wren " from a right-click). */
export function openChat(start = ''): void {
  if (G.ui !== 'none') return;
  const c = el();
  c.box.hidden = false;
  c.input.value = start;
  c.input.focus();
  showNames();
  G.ui = 'chat';
}

function send(): void {
  const c = el();
  const text = c.input.value.trim().slice(0, MAX);
  c.input.value = '';
  if (text && isWhisper(text)) {
    const w = parseWhisper(text, online());
    if (w && 'error' in w) {
      if (w.error === 'nothing_said') return openAgain(`/w ${w.typed} `); // the name's right: now the words
      chatLine('Nobody awake by that name.', 'note');
    } else if (w && !sender?.(w.text, w.to))
      chatLine("Not connected right now, so that wasn't sent.", 'note');
    // sent: the server's echo shows it ("you whisper to …"), never shown here first
  } else if (text) {
    if (!sender) chatLine('You: ' + text);
    else if (!sender(text)) chatLine("Not connected right now, so that wasn't sent.", 'note');
  }
  closeChat();
}
function openAgain(start: string): void {
  if (!input) return;
  input.value = start;
  showNames();
}

/** Close the chat; with a click target, only if the click was outside it. */
export function closeChat(clicked: Node | null = null): void {
  if (G.ui !== 'chat' || (clicked && box?.contains(clicked))) return;
  if (box) box.hidden = true;
  if (names) names.hidden = true;
  input?.blur();
  G.ui = 'none';
}

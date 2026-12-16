// Adults only (accounts.md §17; Azia, #311): before a NEW account is made, one question, "Are you 18 or older?".
// The game connects as usual; a returning player never sees this. Only when the server closes with 4005 (a new
// account without `adult=1`; nothing was stored) does this card ask. Yes is remembered on this device and the game
// connects again with `adult=1`. No shows a kind "not yet" and connects no more; nothing is sent or stored. Text is
// set with textContent only (security.md §15).
import { G } from '../state.ts';

const KEY = 'lh.adult';
let card: HTMLElement | null = null;
let onYes: (() => void) | null = null;
let state: 'hidden' | 'asking' | 'notYet' = 'hidden';

/** Whether this device has already said yes (so `adult=1` goes on the connection from the start). */
export function saidAdult(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function el(): HTMLElement {
  if (card) return card;
  card = document.createElement('section');
  card.id = 'adultsCard';
  card.hidden = true;
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  document.body.append(card);
  return card;
}

function show(title: string, text: string, buttons: [string, () => void][]): void {
  const c = el();
  const h = document.createElement('h2');
  h.textContent = title;
  const p = document.createElement('p');
  p.textContent = text;
  const row = document.createElement('div');
  row.className = 'choices';
  for (const [label, act] of buttons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', act);
    row.append(b);
  }
  c.replaceChildren(h, p, row);
  c.hidden = false;
  G.ui = 'adults';
  (row.firstElementChild as HTMLButtonElement | null)?.focus();
}

/** The server said a new account needs the answer first: ask. `yes` connects again with `adult=1`. */
export function askAdult(yes: () => void): void {
  onYes = yes;
  state = 'asking';
  show('Lantern Hollow is for adults', 'The hollow is for people aged 18 and over. Are you 18 or older?', [
    ["Yes, I'm 18 or older", answerYes],
    ['No', answerNo],
  ]);
}

function answerYes(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    /* private mode: asked again next time, which is fine */
  }
  if (card) card.hidden = true;
  state = 'hidden';
  if (G.ui === 'adults') G.ui = 'none';
  onYes?.();
}

function answerNo(): void {
  state = 'notYet';
  show(
    'Not yet',
    "The hollow is only for adults. Thank you for being honest. Nothing about you has been kept. The door will still be here when you're 18.",
    [],
  );
}

/** For tests. */
export function adultsState(): { state: typeof state; title: string | null } {
  return { state, title: card && !card.hidden ? (card.querySelector('h2')?.textContent ?? null) : null };
}

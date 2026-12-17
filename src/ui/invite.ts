// Invite codes (accounts.md §17 step 3; backend1's #477): only a NEW account the server refuses without a code (the
// socket closes with 4008 `invite_needed`; nothing was stored) sees this card. The typed code goes in a POST body to
// /me/invite (never a URL, never logged, never stored: the field is cleared once sent); 200 holds it for this email
// for ten minutes, and the game connects again. 400 `invite_invalid`, 429 `invite_wait` (`retryAt`). Never connects
// again by itself after a 4008. Words: characters' [DEFAULT, Azia to confirm]. Text only (security.md §15).
import { G } from '../state.ts';

const T = {
  title: 'An invitation',
  text: 'The hollow is small, and everyone here was invited. Type the code you were given.',
  label: 'Invite code',
  placeholder: 'XXXX-XXXX-XX',
  go: 'Enter the hollow',
  checking: 'Checking…',
  invalid:
    "That code doesn't open the door. Check it and try again, or ask the person who invited you for a new one.",
  wait: (t: string) => `That's a lot of tries. You can try again at ${t}.`,
  offline: "Couldn't reach the hollow just now. Try again in a moment.",
};

let card: HTMLElement | null = null;
let url = '/me/invite';
let onOk: (() => void) | null = null;
let state: 'hidden' | 'asking' | 'checking' = 'hidden';
let line = '';
let posts = 0;

/** online.ts: where the code goes (with the dev identity locally). */
export function setInviteUrl(u: string): void {
  url = u;
}

/** Short and in the player's own time, like "4:20 pm". */
const at = (ms: number): string =>
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
    .format(ms)
    .replace(/\s?([AP])M$/i, (_, m: string) => ` ${m.toLowerCase()}m`);

/** Forgiving: case, spaces and dashes don't matter (the server is forgiving about O/I/L too); shown grouped. */
export function tidyCode(s: string): string {
  const c = s
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, 10);
  return [c.slice(0, 4), c.slice(4, 8), c.slice(8)].filter(Boolean).join('-');
}

/** The server needs a code for this new account: ask. `ok` connects again once one is held. */
export function askInvite(ok: () => void): void {
  onOk = ok;
  state = 'asking';
  line = '';
  if (!card) {
    card = document.createElement('section');
    card.id = 'inviteCard';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    document.body.append(card);
  }
  const h = document.createElement('h2');
  h.textContent = T.title;
  const p = document.createElement('p');
  p.textContent = T.text;
  const label = document.createElement('label');
  label.textContent = T.label;
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'inviteCode';
  input.maxLength = 16;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = T.placeholder;
  input.setAttribute('autocapitalize', 'characters');
  label.append(input);
  const status = document.createElement('p');
  status.className = 'invite-status';
  status.setAttribute('aria-live', 'polite');
  const row = document.createElement('div');
  row.className = 'choices';
  const go = document.createElement('button');
  go.type = 'button';
  go.id = 'inviteGo';
  go.textContent = T.go;
  go.disabled = true;
  row.append(go);
  input.addEventListener('input', () => {
    const t = tidyCode(input.value);
    if (t !== input.value) input.value = t;
    go.disabled = state === 'checking' || t.replace(/-/g, '').length < 10;
  });
  input.addEventListener('keydown', (e) => {
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !go.disabled) go.click();
  });
  const say = (s: string) => {
    line = s;
    status.textContent = s;
  };
  go.addEventListener('click', async () => {
    const code = input.value;
    if (state === 'checking' || !code) return;
    state = 'checking';
    go.disabled = true;
    input.disabled = true;
    say(T.checking);
    posts++;
    let r: Response | null = null;
    try {
      r = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });
    } catch {
      r = null;
    }
    state = 'asking';
    input.disabled = false;
    if (r?.ok) {
      input.value = ''; // held by the server now; nothing here keeps it
      hide();
      onOk?.();
      return;
    }
    go.disabled = false;
    if (!r) return say(T.offline);
    if (r.status === 429) {
      const b = (await r.json().catch(() => null)) as { retryAt?: unknown } | null;
      const t = typeof b?.retryAt === 'number' ? b.retryAt : Date.now() + 3_600_000;
      return say(T.wait(at(t)));
    }
    say(r.status === 400 ? T.invalid : T.offline);
    input.focus();
  });
  card.replaceChildren(h, p, label, status, row);
  card.hidden = false;
  G.ui = 'invite';
  input.focus();
}

function hide(): void {
  if (card) card.hidden = true;
  state = 'hidden';
  line = '';
  if (G.ui === 'invite') G.ui = 'none';
}

/** For tests (never the code). */
export const inviteState = () => ({ state, line, posts, open: !!card && !card.hidden });

// ⚙ → Privacy and data → "Delete my account" (accounts.md §17, backend.md §20.10; backend1's #433). Wording is
// characters' docs/design/drafts/account-delete.md [DEFAULT, Azia to confirm]: plain, no guilt, no pressure (§16.10),
// the export offered first, one typed confirmation (the living settler's name, or DELETE between lives). The server
// checks the same thing (case and spaces ignored) and answers `accountDeleted`, then closes the socket for good.
// Text only (§15). Online only: there is nothing to delete in solo play.
import { exportSection } from './exportData.ts';

type Sender = (confirm: string) => string;
let send: Sender | null = null;
/** Who you are now: the living settler's name, or null between lives (or before your first settler). */
let who: () => string | null = () => null;

/** online.ts: how to send the delete (null when solo), and who the confirmation names. */
export function setDeleteSender(s: Sender | null, name: () => string | null): void {
  send = s;
  who = name;
}

const T = {
  title: 'Delete your account',
  intro: 'If you leave, the hollow keeps the shape of what you did, but not who you were.',
  what: [
    "Your account, every settler you've been, your bag, your camp and your chats are deleted.",
    'The townsfolk will remember you only as “a drifter”, in their own words, never yours.',
    'Any memorial trees stay, without a name.',
    'Removed now; older backups expire within 12 months, and are never restored with you in them.',
    "This can't be undone. If you come back later, you'll start as someone new.",
  ],
  first: 'Want a copy first?',
  labelName: (n: string) => `To confirm, type your settler's name: ${n}`,
  labelWord: 'To confirm, type DELETE',
  mismatchName: (n: string) => `That's not quite it. Type ${n}, exactly as it's written above.`,
  mismatchWord: 'Type DELETE, in capitals.',
  go: 'Delete my account',
  keep: 'Keep my account',
  done: 'Your account has been deleted. Thank you for the time you spent in the hollow.',
  failed: 'Something went wrong, and nothing has been deleted. Please try again in a moment.',
  offline: "You can delete your account once you're connected to the hollow.",
};

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

let pending: string | null = null;
let shown: 'none' | 'screen' | 'done' = 'none';
let status: HTMLElement | null = null;
let goBtn: HTMLButtonElement | null = null;
let box: HTMLInputElement | null = null;

/** Fill `c` with the delete screen; `keep` goes back (Keep my account, Esc). */
export function renderDelete(c: HTMLElement, keep: () => void): void {
  shown = 'screen';
  pending = null;
  const name = who();
  const h = document.createElement('h2');
  h.textContent = T.title;
  const intro = document.createElement('p');
  intro.textContent = T.intro;
  const ul = document.createElement('ul');
  ul.className = 'delete-what';
  for (const t of T.what) {
    const li = document.createElement('li');
    li.textContent = t;
    ul.append(li);
  }
  const first = document.createElement('p');
  first.className = 'delete-first';
  first.textContent = T.first;
  const exp = exportSection();
  exp.querySelector('h3')?.remove();
  exp.querySelector('p:not(.exportStatus)')?.remove();
  const label = document.createElement('label');
  label.className = 'delete-confirm';
  label.textContent = name ? T.labelName(name) : T.labelWord;
  box = document.createElement('input');
  box.type = 'text';
  box.id = 'deleteConfirm';
  box.maxLength = 64;
  box.autocomplete = 'off';
  box.spellcheck = false;
  box.placeholder = name ?? 'DELETE';
  label.append(box);
  status = document.createElement('p');
  status.className = 'delete-status';
  status.setAttribute('aria-live', 'polite');
  const row = document.createElement('div');
  row.className = 'choices';
  goBtn = document.createElement('button');
  goBtn.type = 'button';
  goBtn.id = 'deleteGo';
  goBtn.className = 'danger';
  goBtn.textContent = T.go;
  goBtn.disabled = true;
  const keepBtn = document.createElement('button');
  keepBtn.type = 'button';
  keepBtn.id = 'deleteKeep';
  keepBtn.textContent = T.keep;
  keepBtn.addEventListener('click', keep);
  row.append(keepBtn, goBtn);
  const matches = () =>
    name ? norm(box?.value ?? '') === norm(name) : (box?.value ?? '').trim() === 'DELETE';
  box.addEventListener('input', () => {
    if (!goBtn || !status || !send) return; // solo: the offline line stays
    goBtn.disabled = !send || !matches() || pending !== null;
    // only once they've typed as much as the name, so it doesn't scold mid-word
    const typed = box?.value.trim() ?? '';
    status.textContent =
      typed && !matches() && typed.length >= (name ?? 'DELETE').length && !pending
        ? name
          ? T.mismatchName(name)
          : T.mismatchWord
        : '';
  });
  box.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') keep();
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && goBtn && !goBtn.disabled) goBtn.click();
  });
  goBtn.addEventListener('click', () => {
    if (!send || !matches() || pending || !box || !goBtn || !status) return;
    pending = send(box.value.trim());
    goBtn.disabled = true;
    box.disabled = true;
    status.textContent = '';
  });
  if (!send) status.textContent = T.offline;
  c.replaceChildren(h, intro, ul, first, exp, label, status, row);
  keepBtn.focus();
}

/** The server deleted the account: the one closing line, and nothing else (the socket closes next). */
export function onAccountDeleted(c: HTMLElement): void {
  shown = 'done';
  pending = null;
  const p = document.createElement('p');
  p.className = 'delete-done';
  p.textContent = T.done;
  c.replaceChildren(p);
  c.hidden = false;
}

/** `delete_refused`: nothing changed; try again. */
export function onDeleteRefused(replyTo: string | undefined): void {
  if (shown !== 'screen' || (replyTo && pending && replyTo !== pending)) return;
  pending = null;
  if (status) status.textContent = T.failed;
  if (box) box.disabled = false;
  if (goBtn) goBtn.disabled = !send;
}

/** For tests. */
export const deleteState = () => ({
  shown,
  pending: pending !== null,
  status: status?.textContent ?? '',
  canDelete: !!goBtn && !goBtn.disabled,
  placeholder: box?.placeholder ?? '',
});

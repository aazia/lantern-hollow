// Azia's invite codes (accounts.md §17; backend1's #477): an "Invites" button beside Ops, only after `adminWelcome`.
// The panel lists every code (who it's for, made, expires, used by which settler, revoked) and makes new ones: a
// label (required) and an optional expiry in days (at most 90). A new code is shown ONCE, here, with Copy, and is
// never kept: not in a variable after the panel closes, not in storage, never logged. Unused codes can be revoked.
// Text only (security.md §15). Words: characters' [DEFAULT, Azia to confirm].
import { G } from '../state.ts';
import { makePanel, type Panel } from './panel.ts';

/** One code as the server lists it (server/core/invites.ts InviteRow): never the code itself. */
export interface InviteRow {
  id: string;
  label: string;
  createdAt: number;
  expiresAt: number | null;
  usedAt: number | null;
  usedBy: string | null;
  revokedAt: number | null;
}

let listUrl = '/admin/invites';
let oneUrl: (id: string) => string = (id) => `/admin/invites/${encodeURIComponent(id)}`;
let panel: Panel | null = null;
let button: HTMLButtonElement | null = null;
let rows: InviteRow[] = [];

/** Where the list, new codes and revokes go (online.ts adds the dev identity). */
export function setInviteAdminUrls(list: string, one: (id: string) => string): void {
  listUrl = list;
  oneUrl = one;
}

const el = (tag: string, text = '', cls = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const day = (ms: number): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'America/New_York' }).format(
    ms,
  );

function stateOf(r: InviteRow, now = Date.now()): string {
  if (r.usedAt !== null) return `used by ${r.usedBy ?? 'a drifter'}, ${day(r.usedAt)}`;
  if (r.revokedAt !== null) return `revoked ${day(r.revokedAt)}`;
  if (r.expiresAt !== null && r.expiresAt <= now) return `expired ${day(r.expiresAt)}`;
  return r.expiresAt !== null ? `unused · expires ${day(r.expiresAt)}` : 'unused';
}
const open = (r: InviteRow, now = Date.now()): boolean =>
  r.usedAt === null && r.revokedAt === null && (r.expiresAt === null || r.expiresAt > now);

function row(r: InviteRow, list: HTMLElement): HTMLElement {
  const c = el('article', '', open(r) ? 'invite-row' : 'invite-row done');
  c.dataset.invite = r.id;
  c.append(el('b', r.label), el('span', `made ${day(r.createdAt)} · ${stateOf(r)}`, 'meta'));
  if (!open(r)) return c;
  const err = el('span', '', 'err');
  err.hidden = true;
  const revoke = el('button', 'Revoke', 'revoke') as HTMLButtonElement;
  revoke.type = 'button';
  revoke.addEventListener('click', async () => {
    revoke.disabled = true;
    err.hidden = true;
    let ok = false;
    try {
      ok = (await fetch(oneUrl(r.id), { method: 'DELETE' })).ok;
    } catch {}
    if (ok) {
      r.revokedAt = Date.now();
      show(list);
    } else {
      revoke.disabled = false;
      err.textContent = "Couldn't revoke it. Try again.";
      err.hidden = false;
    }
  });
  c.append(revoke, err);
  return c;
}

function show(list: HTMLElement): void {
  list.replaceChildren();
  if (!rows.length) return void list.append(el('p', 'No codes yet.', 'none'));
  list.append(...rows.map((r) => row(r, list)));
}

async function load(list: HTMLElement): Promise<void> {
  list.replaceChildren(el('p', 'Loading…'));
  try {
    const r = await fetch(listUrl, { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    rows = (await r.json()) as InviteRow[];
    show(list);
  } catch {
    list.replaceChildren(el('p', "Couldn't load the codes. Try Refresh.", 'err'));
  }
}

/** The new code, once: shown with Copy until the panel closes; nothing else holds it. */
function reveal(at: HTMLElement, label: string, code: string): void {
  const box = el('div', '', 'invite-new');
  const say = el('p', `Here's the code for ${label}. Copy it now: you won't see it again.`);
  const c = el('code', code, 'invite-code');
  const copy = el('button', 'Copy', 'copy') as HTMLButtonElement;
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code);
      copy.textContent = 'Copied';
    } catch {
      // no clipboard (an insecure page): select it so Cmd/Ctrl-C works
      const range = document.createRange();
      range.selectNodeContents(c);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(range);
    }
  });
  box.append(say, c, copy);
  at.replaceChildren(box);
}

function build(root: HTMLElement): void {
  const head = el('header');
  head.append(el('h2', 'Invite codes (only you see this)'));
  const refresh = el('button', 'Refresh') as HTMLButtonElement;
  refresh.type = 'button';
  head.append(refresh);
  // make one: who it's for, and (optionally) how many days it lasts
  const form = el('form', '', 'invite-make') as HTMLFormElement;
  const label = document.createElement('input');
  label.type = 'text';
  label.id = 'inviteLabel';
  label.maxLength = 60;
  label.placeholder = 'Who is it for?';
  label.setAttribute('aria-label', 'Who is it for?');
  const days = document.createElement('input');
  days.type = 'number';
  days.id = 'inviteDays';
  days.min = '1';
  days.max = '90';
  days.placeholder = 'days (optional)';
  days.setAttribute('aria-label', 'Expires after how many days (optional, at most 90)');
  const make = el('button', 'Make a code') as HTMLButtonElement;
  make.type = 'submit';
  make.id = 'inviteMake';
  const made = el('div', '', 'invite-made');
  made.setAttribute('aria-live', 'polite');
  form.append(label, days, make);
  const list = el('div', '', 'invite-list');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const who = label.value.trim();
    if (!who) return void made.replaceChildren(el('p', 'Say who the code is for.', 'err'));
    const n = Number(days.value);
    make.disabled = true;
    made.replaceChildren();
    try {
      const r = await fetch(listUrl, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          days.value && n > 0 ? { label: who, expiresDays: Math.min(90, n) } : { label: who },
        ),
      });
      if (!r.ok) throw new Error(String(r.status));
      const { code } = (await r.json()) as { id: string; code: string };
      reveal(made, who, code);
      label.value = '';
      days.value = '';
      void load(list);
    } catch {
      made.replaceChildren(el('p', "Couldn't make a code. Try again.", 'err'));
    }
    make.disabled = false;
  });
  refresh.addEventListener('click', () => void load(list));
  root.replaceChildren(head, form, made, list);
  void load(list);
}

/** The server said this player is Azia (adminWelcome): add the button. Idempotent. */
export function enableInvites(): void {
  if (button) return;
  button = document.createElement('button');
  button.id = 'invitesButton';
  button.type = 'button';
  button.textContent = 'Invites';
  document.body.append(button);
  // closing it drops the shown code: the panel is rebuilt from the list next time
  panel = makePanel('inviteAdmin', 'invites', 'Invite codes', build, button, () =>
    panel?.el.replaceChildren(),
  );
}

export const closeInvites = (clicked: Node | null = null): void => panel?.close(clicked);

/** For tests (labels and states, never a code). */
export const invitesState = () => ({
  button: !!button,
  open: G.ui === 'invites',
  rows: [...document.querySelectorAll('#inviteAdmin .invite-row')].map((r) => ({
    id: (r as HTMLElement).dataset.invite,
    text: r.querySelector('b')?.textContent ?? '',
    meta: r.querySelector('.meta')?.textContent ?? '',
    canRevoke: !!r.querySelector('.revoke'),
  })),
});

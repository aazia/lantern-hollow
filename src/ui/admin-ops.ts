// Azia's ops alerts (engineering.md §19.10, backend1's #444): the server's own trouble (budget marks, a stalled
// world, an injection attempt, a dead job, a failed backup or account deletion), apart from the wellbeing banner
// (./alerts.ts), which is about a person. Only after the server's `adminWelcome` (GET /admin/ops-alerts answers 403 to
// anyone else). An "Ops" button beside Relationships shows how many are unseen; the panel lists them, unseen first,
// each with Seen. `detail` is numbers and ids only (the server keeps player text out); shown as text, never HTML.
// Fetched on adminWelcome, on opening and on Refresh; never stored.
import { G } from '../state.ts';
import { makePanel, type Panel } from './panel.ts';

/** One alert as the server sends it (server/core/ops-alerts.ts OpsAlert). */
export interface OpsAlert {
  id: string;
  kind: string;
  at: number;
  lastAt: number;
  count: number;
  detail: Record<string, number | string | boolean>;
  seenAt: number | null;
  seenBy: string | null;
}

/** What each kind means, in a line Azia can act on; an unknown kind shows as it is. */
const KINDS: Record<string, string> = {
  budget: 'AI spend passed a mark',
  hard_day: "AI stopped for the day: the day's hard cap",
  tick_stalled: 'The world stopped ticking',
  injection_hit: 'A prompt-injection attempt',
  error_spike: 'AI errors: the circuit opened',
  job_dead: 'A background job gave up',
  backup_failed: 'A backup failed',
  account_delete_failed: 'An account deletion failed',
};

let listUrl = '/admin/ops-alerts';
let seenUrl: (id: string) => string = (id) => `/admin/ops-alerts/${encodeURIComponent(id)}/seen`;
let panel: Panel | null = null;
let button: HTMLButtonElement | null = null;
let alerts: OpsAlert[] = [];
let fetches = 0;

/** Where the list and Seen go (online.ts adds the dev identity). */
export function setOpsUrls(list: string, seen: (id: string) => string): void {
  listUrl = list;
  seenUrl = seen;
}

const el = (tag: string, text = '', cls = ''): HTMLElement => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const when = (ms: number): string =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/New_York',
  }).format(ms);

const unseen = (): number => alerts.filter((a) => a.seenAt === null).length;
function label(): void {
  if (!button) return;
  const n = unseen();
  button.textContent = n ? `Ops (${n})` : 'Ops';
  button.classList.toggle('has', n > 0);
}

function row(a: OpsAlert, body: HTMLElement): HTMLElement {
  const c = el('article', '', a.seenAt === null ? 'ops-row' : 'ops-row seen');
  c.dataset.ops = a.id;
  const times = a.count > 1 ? ` · ${a.count} times, last ${when(a.lastAt)}` : '';
  c.append(el('b', KINDS[a.kind] ?? a.kind), el('span', `${when(a.at)}${times}`, 'meta'));
  const d = Object.entries(a.detail);
  if (d.length) c.append(el('span', d.map(([k, v]) => `${k} ${String(v)}`).join(' · '), 'detail'));
  if (a.seenAt !== null) {
    c.append(el('span', `seen ${when(a.seenAt)}`, 'meta'));
    return c;
  }
  const err = el('span', '', 'err');
  err.hidden = true;
  const seen = el('button', 'Seen', 'seen') as HTMLButtonElement;
  seen.type = 'button';
  seen.addEventListener('click', async () => {
    seen.disabled = true;
    err.hidden = true;
    let ok = false;
    try {
      ok = (await fetch(seenUrl(a.id), { method: 'POST' })).ok;
    } catch {}
    if (ok) {
      a.seenAt = Date.now();
      show(body);
    } else {
      seen.disabled = false;
      err.textContent = "Couldn't mark it seen. Try again.";
      err.hidden = false;
    }
  });
  c.append(seen, err);
  return c;
}

function show(body: HTMLElement): void {
  label();
  body.replaceChildren();
  if (!alerts.length) return void body.append(el('p', 'Nothing has gone wrong.', 'none'));
  // unseen first (newest first), then the seen ones the server still keeps
  const order = [...alerts].sort(
    (a, b) => Number(a.seenAt !== null) - Number(b.seenAt !== null) || b.lastAt - a.lastAt,
  );
  body.append(...order.map((a) => row(a, body)));
}

/** Ask the server for the list; the panel's body, if open, shows it. */
async function load(body: HTMLElement | null): Promise<void> {
  if (body) body.replaceChildren(el('p', 'Loading…'));
  fetches++;
  try {
    const r = await fetch(listUrl, { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    alerts = (await r.json()) as OpsAlert[];
    label();
    if (body) show(body);
  } catch {
    body?.replaceChildren(el('p', "Couldn't load the ops alerts. Try Refresh.", 'err'));
  }
}

function build(root: HTMLElement): void {
  const head = el('header');
  head.append(el('h2', 'Ops alerts (only you see this)'));
  const body = el('div', '', 'ops-body');
  const refresh = el('button', 'Refresh') as HTMLButtonElement;
  refresh.type = 'button';
  refresh.addEventListener('click', () => void load(body));
  head.append(refresh);
  root.replaceChildren(head, body);
  void load(body);
}

/** The server said this player is Azia (adminWelcome): add the button and count what's waiting. Idempotent. */
export function enableOps(): void {
  if (!button) {
    button = document.createElement('button');
    button.id = 'opsButton';
    button.type = 'button';
    button.textContent = 'Ops';
    document.body.append(button);
    panel = makePanel('opsAlerts', 'ops', 'Ops alerts', build, button);
  }
  void load(null);
}

export const closeOps = (clicked: Node | null = null): void => panel?.close(clicked);

/** For tests. */
export const opsState = () => ({
  button: button ? button.textContent : null,
  open: G.ui === 'ops',
  fetches,
  rows: [...document.querySelectorAll('#opsAlerts .ops-row')].map((r) => ({
    id: (r as HTMLElement).dataset.ops,
    seen: r.classList.contains('seen'),
    text: r.textContent,
  })),
});

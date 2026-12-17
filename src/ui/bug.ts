// The "Beta" label and the in-game bug report (LAUNCH-PLAN checklist; plan approved by the PM, 2026-12-16).
// A small "Beta" pill sits in the corner by the gear; it, and ⚙ → "Report a bug", open a card with one text box.
// A report carries the player's words and a little context that names nobody (build, quality, browser, rounded
// position, what was open, connection, the last console errors, the time) and never a screenshot (backend1's
// `bugReport` schema). It goes to the
// server when one is listening (`setBugSender`, wired once backend's message exists); until then, or offline, it is
// kept on this device (at most MAX_KEPT) and sent on the next connection. Text is set with textContent only (§15).
import { G } from '../state.ts';
import { P } from '../player/player.ts';
import { makePanel, type Panel } from './panel.ts';

/** The "Beta" label by the gear; false once the beta is over. */
export const BETA = true;
export const MAX_BUG_CHARS = 1000;
const MAX_KEPT = 5;
const MAX_ERRORS = 20;
const KEY = 'lh_bug_queue';

/** backend1's schema (strict: no other keys). */
export interface BugContext {
  version: string;
  commit: string;
  quality: string;
  ua: string;
  gpu?: string;
  pos: { x: number; z: number };
  ui: string;
  net: string;
  errors: string[];
  /** Client epoch ms. */
  at: number;
}
export interface BugReport {
  text: string;
  context: BugContext;
}

/** The last console errors and uncaught failures, newest last (what a report attaches). */
const errors: string[] = [];
const keepError = (s: string): void => {
  errors.push(s.slice(0, 200));
  if (errors.length > MAX_ERRORS) errors.shift();
};

let send: ((r: BugReport) => boolean) | null = null;
let netStatus: () => string = () => 'solo';
let panel: Panel | null = null;
let status: HTMLElement | null = null;

const read = (): BugReport[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? (v as BugReport[]).slice(-MAX_KEPT) : [];
  } catch {
    return [];
  }
};
const write = (q: BugReport[]): void => {
  try {
    if (q.length) localStorage.setItem(KEY, JSON.stringify(q.slice(-MAX_KEPT)));
    else localStorage.removeItem(KEY);
  } catch {}
};

function gpu(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch {
    return '';
  }
}

/** What a report says about the game right now: nothing that names the player. */
export function bugContext(): BugContext {
  // the bundle's hashed file name ("index-AbC123.js") names the build; there is no commit in the client yet
  let build = 'dev';
  try {
    build = new URL(import.meta.url).pathname.split('/').pop() || 'dev';
  } catch {}
  const g = gpu();
  return {
    version: build.slice(0, 32),
    commit: '',
    quality: String(G.Q).slice(0, 16),
    ua: navigator.userAgent.slice(0, 200),
    ...(g && { gpu: g.slice(0, 200) }),
    pos: { x: Math.round(P.x), z: Math.round(P.z) },
    ui: G.ui === 'none' ? '' : G.ui.slice(0, 32),
    net: netStatus().slice(0, 16),
    errors: [...errors],
    at: Date.now(),
  };
}

/** Send what was kept while nobody was listening; what fails to go stays. */
function flush(): void {
  if (!send) return;
  const left = read().filter((r) => !send?.(r));
  write(left);
}

/** The server's way in (online.ts, once backend's message exists); null when offline. */
export function setBugSender(
  s: ((r: BugReport) => boolean) | null,
  status: () => string = () => 'online',
): void {
  send = s;
  netStatus = s ? status : () => 'solo';
  flush();
}

/** The server's answer to a report: in the well, or refused (too many today, or not a report it can take). */
export function bugAnswered(refused?: string): void {
  if (!status || !refused) return;
  status.textContent =
    refused === 'too_often'
      ? "That's a lot of reports today. Thank you; anything more can wait for tomorrow."
      : "That report couldn't be sent.";
}

function submit(text: string): 'sent' | 'kept' | 'empty' {
  const t = text.trim().slice(0, MAX_BUG_CHARS);
  if (!t) return 'empty';
  const r: BugReport = { text: t, context: bugContext() };
  if (send?.(r)) return 'sent';
  write([...read(), r]);
  return 'kept';
}

function render(el: HTMLElement): void {
  const h = document.createElement('h2');
  h.textContent = 'Something wrong?';
  const p = document.createElement('p');
  p.textContent = 'Tell us what happened.';
  const box = document.createElement('textarea');
  box.id = 'bugText';
  box.maxLength = MAX_BUG_CHARS;
  box.rows = 5;
  box.placeholder = 'What were you doing, and what went wrong?';
  // keys typed here never reach the game (input.ts), so Esc closes the card from here
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeBug();
  });
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = 'Send';
  status = document.createElement('p');
  status.className = 'bugStatus';
  status.setAttribute('aria-live', 'polite');
  go.addEventListener('click', () => {
    const r = submit(box.value);
    if (!status) return;
    if (r === 'empty') status.textContent = 'Write a few words first.';
    else {
      status.textContent = r === 'sent' ? 'Sent. Thank you.' : "Saved. It will go when you're online.";
      box.value = '';
    }
  });
  el.replaceChildren(h, p, box, go, status);
  setTimeout(() => box.focus(), 0);
}

export const openBug = (): void => {
  if (G.ui === 'settings') G.ui = 'none'; // from ⚙: the card replaces the settings panel
  document.getElementById('settings')?.setAttribute('hidden', '');
  panel?.open();
};
export const closeBug = (t: Node | null = null): void => panel?.close(t);

export function initBug(): void {
  addEventListener('error', (e) => keepError(String(e.message)));
  addEventListener('unhandledrejection', (e) => keepError(`unhandled: ${String(e.reason)}`));
  const ce = console.error.bind(console);
  console.error = (...a: unknown[]) => {
    keepError(a.map(String).join(' '));
    ce(...a);
  };
  const pill = document.createElement('button');
  pill.id = 'betaPill';
  pill.type = 'button';
  pill.textContent = 'Beta';
  pill.title = 'Lantern Hollow is in beta. Click to report a bug.';
  // never in screenshots (the goldens; ?beta shows it there for its own tests) nor once the beta is over
  const q = new URLSearchParams(location.search);
  pill.hidden = !BETA || (q.has('shot') && !q.has('beta'));
  document.body.append(pill);
  panel = makePanel('bugCard', 'bug', 'Report a bug', render, pill);
}

/** For tests. */
export function bugState(): { open: boolean; kept: number; status: string | null; pill: boolean } {
  return {
    open: G.ui === 'bug',
    kept: read().length,
    status: status?.textContent || null,
    pill: !document.getElementById('betaPill')?.hidden,
  };
}
